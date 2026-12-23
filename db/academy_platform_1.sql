-- ============================================================================
-- academy_platform_1 · Aurix Academy: cursos protegidos, elección de cursos y acceso por cuenta
-- ============================================================================
-- PROPUESTA · NO APLICADA. Requiere academy_founders_1 + aurix_promotions_1 + academy_founders_public_1.
-- Aplicar primero en aurix-staging y certificar con academy_platform_1_certification.sql; en producción
-- sólo con el OK expreso de Rubén. Rollback: academy_platform_1_rollback.sql.
--
-- Reglas (las mismas que services/academy-founders-engine.js · resolve/choose):
--   · Curso COMPRADO suelto: tuyo para siempre (salvo reembolso o disputa perdida).
--   · FUNDADOR con plaza confirmada: elige cursos según su calendario, contado desde el PRIMER pago:
--       original → días 0, 1, 8, 15, 22, 29, 36, 43, 50, 57 (10 elecciones);
--       piloto   → 1 curso de entrada durante la prueba + días 0, 7 … 56 (9 elecciones).
--     El calendario lo fija la plaza (seats.schedule) y nunca se mezcla.
--   · En la PRUEBA (plaza reservada): 1 curso de entrada si la plaza es 'piloto' (por defecto, decisión de Rubén); 'original', nada.
--   · Con un cobro fallido en curso (past_due): conserva lo abierto, no elige nada nuevo.
--   · Plaza PERDIDA: pierde los cursos elegidos como fundador; conserva los comprados, el progreso y las notas.
--   · Ninguna lección viaja sin acceso: el cuerpo sólo sale de aurix_academy_lesson(), por cuenta, con
--     un tope de lecciones distintas al día.
-- ============================================================================
begin;

-- ── Catálogo y contenido (sólo el servidor los lee) ──────────────────────────
create table academy.courses (
  id          text primary key,
  title       text not null,
  initiation  boolean not null default false,       -- elegible como curso de la prueba (piloto)
  price_cents int  check (price_cents is null or price_cents > 0),
  position    int  not null default 0,
  edition     int  not null default 1,
  archived    boolean not null default false,       -- fuera del catálogo; sigue en el perfil de quien lo tiene
  updated_at  timestamptz not null default now()
);
create table academy.lessons (
  id           text primary key,                    -- p. ej. finanzas.03-01-pagate-primero
  course_id    text not null references academy.courses(id) on delete cascade,
  module_n     int  not null,
  module_title text not null,
  lesson_n     int  not null,
  title        text not null,
  minutes      int  not null default 0,
  position     int  not null,
  updated_at   timestamptz not null default now()
);
create index lessons_course_idx on academy.lessons (course_id, position);
create table academy.lesson_bodies (
  lesson_id  text primary key references academy.lessons(id) on delete cascade,
  html       text  not null,
  test       jsonb not null default '[]'::jsonb,
  essentials jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
create table academy.progress (
  user_id      uuid not null references auth.users(id) on delete cascade,
  lesson_id    text not null references academy.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create table academy.lesson_reads (
  user_id  uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null,
  day      date not null default (now() at time zone 'Europe/Madrid')::date,
  first_at timestamptz not null default now(),
  primary key (user_id, lesson_id, day)
);
create table academy.settings (
  key   text primary key,
  value jsonb not null
);
-- Tope de lecciones DISTINTAS por cuenta y día: protege contra descargar un curso entero de golpe.
insert into academy.settings (key, value) values ('daily_lessons', '25'::jsonb), ('trial_course', 'true'::jsonb);   -- curso de regalo en la prueba: decisión de Rubén (23-12)

alter table academy.courses       enable row level security;
alter table academy.lessons       enable row level security;
alter table academy.lesson_bodies enable row level security;
alter table academy.progress      enable row level security;
alter table academy.lesson_reads  enable row level security;
alter table academy.settings      enable row level security;
revoke all on academy.courses, academy.lessons, academy.lesson_bodies, academy.progress,
              academy.lesson_reads, academy.settings from public, anon, authenticated;

-- Curso de entrada durante la prueba: lo decide academy.settings.trial_course (ENCENDIDO por decisión de Rubén, 23-12).
-- Se fija en la plaza al CREARLA y no cambia después: los dos calendarios nunca se mezclan en una cuenta.
create or replace function academy.seat_schedule_default() returns trigger
language plpgsql set search_path = academy, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    new.schedule := case when coalesce((select (value)::text::boolean from academy.settings where key = 'trial_course'), false)
                         then 'piloto' else 'original' end;
  end if;
  return new;
end $$;
revoke all on function academy.seat_schedule_default() from public, anon, authenticated;
create trigger seats_schedule_default before insert on academy.seats
  for each row execute function academy.seat_schedule_default();

-- ── Acceso de una cuenta (la única regla; la usan todas las funciones) ────────
create or replace function academy.access_of(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = academy, public, pg_temp as $$
declare
  v_seat academy.seats%rowtype; v_courses jsonb := '{}'::jsonb; r record;
  v_offsets int[]; v_trial int := 0; v_credits int := 0; v_used int := 0; v_next timestamptz := null;
  v_founder boolean; v_trialing boolean; v_past_due boolean := false; v_can boolean; v_eligible jsonb; d int;
begin
  -- 1 · comprados: para siempre
  for r in select distinct p.course_id from academy.purchases p
            where p.user_id = p_user and p.refunded_at is null and not (p.disputed_at is not null and p.dispute_won is not true)
  loop v_courses := v_courses || jsonb_build_object(r.course_id, 'purchase'); end loop;

  select * into v_seat from academy.seats where user_id = p_user;
  v_founder  := v_seat.status in ('confirmed', 'previo');
  v_trialing := v_seat.status = 'reserved';

  if v_founder or v_trialing then
    if v_seat.schedule = 'piloto' then v_offsets := array[0,7,14,21,28,35,42,49,56]; v_trial := 1;
    else v_offsets := array[0,1,8,15,22,29,36,43,50,57]; end if;
    v_credits := v_trial;
    if v_founder and v_seat.first_payment_at is not null then
      foreach d in array v_offsets loop
        if v_seat.first_payment_at + make_interval(days => d) <= now() then v_credits := v_credits + 1;
        elsif v_next is null then v_next := v_seat.first_payment_at + make_interval(days => d); end if;
      end loop;
    end if;
    -- 2 · elegidos con la plaza (sólo valen mientras la plaza siga viva)
    for r in select c.course_id, c.kind from academy.choices c where c.user_id = p_user loop
      v_used := v_used + 1;
      if not v_courses ? r.course_id then
        v_courses := v_courses || jsonb_build_object(r.course_id, case when r.kind = 'trial' then 'trial' else 'founder' end);
      end if;
    end loop;
    select exists (select 1 from public.subscriptions s where s.user_id = p_user and s.status = 'past_due') into v_past_due;
  end if;

  v_can := (v_founder or v_trialing) and not v_past_due and v_credits > v_used;
  -- En la prueba, sólo cursos de entrada; si ya los tiene todos, cualquiera que no tenga (como el motor).
  select coalesce(jsonb_agg(c.id order by c.position), '[]'::jsonb) into v_eligible
    from academy.courses c
   where not c.archived and not v_courses ? c.id and (not v_trialing or c.initiation);
  if v_trialing and v_eligible = '[]'::jsonb then
    select coalesce(jsonb_agg(c.id order by c.position), '[]'::jsonb) into v_eligible
      from academy.courses c where not c.archived and not v_courses ? c.id;
  end if;

  return jsonb_build_object(
    'state', case when v_founder then 'founder' when v_trialing then 'trial' when v_seat.status = 'lost' then 'former_founder' else 'none' end,
    'schedule', v_seat.schedule,
    'courses', v_courses,
    'choices', jsonb_build_object('used', v_used, 'available', case when v_can then v_credits - v_used else 0 end,
                                  'next', v_next, 'blockedByPayment', v_past_due),
    'eligible', case when v_can then v_eligible else '[]'::jsonb end,
    'serverNow', now());
end $$;
revoke all on function academy.access_of(uuid) from public, anon, authenticated;

-- ── Superficie de la app (authenticated, con su JWT) ──────────────────────────
-- Catálogo sin cuerpos de lección.
create or replace function public.aurix_academy_catalog() returns jsonb
language sql stable security definer set search_path = academy, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'initiation', c.initiation,
           'priceCents', c.price_cents, 'edition', c.edition, 'archived', c.archived,
           'lessons', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'module', l.module_n, 'moduleTitle', l.module_title,
                         'n', l.lesson_n, 'title', l.title, 'minutes', l.minutes) order by l.position), '[]'::jsonb)
                         from academy.lessons l where l.course_id = c.id)) order by c.position), '[]'::jsonb)
  from academy.courses c
$$;

-- Mi acceso y mi progreso.
create or replace function public.aurix_academy_me() returns jsonb
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return academy.access_of(v_user) || jsonb_build_object('completed',
    coalesce((select jsonb_agg(p.lesson_id) from academy.progress p where p.user_id = v_user), '[]'::jsonb));
end $$;

-- Elegir un curso cuando toca. Devuelve 'ok' o el motivo del rechazo.
create or replace function public.aurix_academy_choose(p_course text) returns text
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_acc jsonb; v_seat academy.seats%rowtype;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_seat from academy.seats where user_id = v_user for update;   -- serializa dos elecciones simultáneas
  if not found or v_seat.status not in ('confirmed', 'previo', 'reserved') then return 'no_seat'; end if;
  v_acc := academy.access_of(v_user);
  if (v_acc->'choices'->>'blockedByPayment')::boolean then return 'payment_pending'; end if;
  if (v_acc->'choices'->>'available')::int < 1 then return 'not_yet'; end if;
  if not (v_acc->'eligible') ? p_course then return 'not_eligible'; end if;
  insert into academy.choices (user_id, course_id, kind)
       values (v_user, p_course, case when v_seat.status = 'reserved' then 'trial' else 'founder' end);
  return 'ok';
end $$;

-- Una lección: sólo con acceso a su curso y dentro del tope diario de lecciones distintas.
create or replace function public.aurix_academy_lesson(p_lesson text) returns jsonb
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_course text; v_acc jsonb; v_cap int; v_today date := (now() at time zone 'Europe/Madrid')::date; v_b academy.lesson_bodies%rowtype;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select course_id into v_course from academy.lessons where id = p_lesson;
  if v_course is null then return jsonb_build_object('error', 'not_found'); end if;
  v_acc := academy.access_of(v_user);
  if not (v_acc->'courses') ? v_course then return jsonb_build_object('error', 'locked'); end if;
  if not exists (select 1 from academy.lesson_reads where user_id = v_user and lesson_id = p_lesson and day = v_today) then
    select coalesce((value)::text::int, 25) into v_cap from academy.settings where key = 'daily_lessons';
    if (select count(*) from academy.lesson_reads where user_id = v_user and day = v_today) >= coalesce(v_cap, 25) then
      return jsonb_build_object('error', 'daily_limit');
    end if;
    insert into academy.lesson_reads (user_id, lesson_id, day) values (v_user, p_lesson, v_today) on conflict do nothing;
  end if;
  select * into v_b from academy.lesson_bodies where lesson_id = p_lesson;
  return jsonb_build_object('id', p_lesson, 'html', v_b.html, 'test', v_b.test, 'essentials', v_b.essentials);
end $$;

-- Marcar una lección como completada (sólo si se tiene acceso a su curso).
create or replace function public.aurix_academy_complete(p_lesson text) returns boolean
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_course text;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select course_id into v_course from academy.lessons where id = p_lesson;
  if v_course is null or not (academy.access_of(v_user)->'courses') ? v_course then return false; end if;
  insert into academy.progress (user_id, lesson_id) values (v_user, p_lesson) on conflict do nothing;
  return true;
end $$;

-- ── Carga del contenido (service_role, desde herramientas/subir-contenido.mjs) ─
create or replace function public.aurix_academy_load(p_courses jsonb, p_lessons jsonb) returns jsonb
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare n_c int := 0; n_l int := 0; x jsonb;
begin
  for x in select * from jsonb_array_elements(p_courses) loop
    insert into academy.courses (id, title, initiation, price_cents, position, edition, archived, updated_at)
         values (x->>'id', x->>'title', coalesce((x->>'initiation')::boolean, false), nullif(x->>'priceCents', '')::int,
                 coalesce((x->>'position')::int, 0), coalesce((x->>'edition')::int, 1), coalesce((x->>'archived')::boolean, false), now())
    on conflict (id) do update set title = excluded.title, initiation = excluded.initiation, price_cents = excluded.price_cents,
         position = excluded.position, edition = excluded.edition, archived = excluded.archived, updated_at = now();
    n_c := n_c + 1;
  end loop;
  for x in select * from jsonb_array_elements(p_lessons) loop
    insert into academy.lessons (id, course_id, module_n, module_title, lesson_n, title, minutes, position, updated_at)
         values (x->>'id', x->>'course', (x->>'module')::int, x->>'moduleTitle', (x->>'n')::int, x->>'title',
                 coalesce((x->>'minutes')::int, 0), (x->>'position')::int, now())
    on conflict (id) do update set course_id = excluded.course_id, module_n = excluded.module_n, module_title = excluded.module_title,
         lesson_n = excluded.lesson_n, title = excluded.title, minutes = excluded.minutes, position = excluded.position, updated_at = now();
    insert into academy.lesson_bodies (lesson_id, html, test, essentials, updated_at)
         values (x->>'id', x->>'html', coalesce(x->'test', '[]'::jsonb), coalesce(x->'essentials', '[]'::jsonb), now())
    on conflict (lesson_id) do update set html = excluded.html, test = excluded.test, essentials = excluded.essentials, updated_at = now();
    n_l := n_l + 1;
  end loop;
  return jsonb_build_object('courses', n_c, 'lessons', n_l);
end $$;

-- ── Permisos ──────────────────────────────────────────────────────────────────
revoke all on function public.aurix_academy_catalog()        from public, anon, authenticated;
revoke all on function public.aurix_academy_me()             from public, anon, authenticated;
revoke all on function public.aurix_academy_choose(text)     from public, anon, authenticated;
revoke all on function public.aurix_academy_lesson(text)     from public, anon, authenticated;
revoke all on function public.aurix_academy_complete(text)   from public, anon, authenticated;
revoke all on function public.aurix_academy_load(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.aurix_academy_catalog()      to authenticated;
grant execute on function public.aurix_academy_me()           to authenticated;
grant execute on function public.aurix_academy_choose(text)   to authenticated;
grant execute on function public.aurix_academy_lesson(text)   to authenticated;
grant execute on function public.aurix_academy_complete(text) to authenticated;
grant execute on function public.aurix_academy_load(jsonb, jsonb) to service_role;

commit;

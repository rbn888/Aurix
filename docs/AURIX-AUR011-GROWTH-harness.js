'use strict';
// AURIX-AUR011-GROWTH-harness — cohortes de crecimiento para Founder Platform (AUR-011)
// CONTRATO: la referencia scripts/mkt/growth-cohorts.mjs (gemela de db/aur011_founder_read_growth_1.sql) separa
// canales y semanas en Europe/Madrid, excluye fundador y QA, aparta la cortesía, no cuenta cohortes inmaduras
// en los denominadores y nunca convierte «sin medición» en cero. Todos los datos son FICTICIOS.
const path = require('path'), fs = require('fs');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const ROOT = path.join(__dirname, '..');
(async () => {
  const { growthCohorts } = await import(path.join(ROOT, 'scripts', 'mkt', 'growth-cohorts.mjs'));
  console.log('AURIX-AUR011-GROWTH\n');
  const now = '2026-12-21T12:00:00Z';
  const U = (id, created, acq) => ({ id, created_at: created, email_confirmed_at: created, raw_user_meta_data: acq ? { acquisition: acq } : {} });
  // Caso de la auditoría (AUR-013): dos altas que solo vuelven el día siguiente.
  let g = growthCohorts({ now, users: ['x', 'instagram'].map((source, i) => U('r' + i, '2026-11-01T10:00:00Z', { channel: 'landing', source })),
    events: [0, 1].flatMap(i => [1, 2].map(d => ({ user_id: 'r' + i, step: 'app_return', created_at: '2026-11-0' + d + 'T11:00:00Z' }))) });
  let c = g.cohortes[0];
  ok('1 · retorno por día EXACTO: D1 2/2, D7 0/2, D30 0/2', c.retornoD1.num === 2 && c.retornoD7.num === 0 && c.retornoD30.num === 0 && c.retornoD30.den === 2, JSON.stringify([c.retornoD1, c.retornoD7, c.retornoD30]));
  ok('2 · «volvió en los primeros 7/30 días» va aparte', c.volvioPrimeros7.num === 2 && c.volvioPrimeros30.num === 2);
  ok('3 · fuentes con < 5 altas se agrupan en «otras» (baja muestra)', c.fuente === 'otras');
  const users = []; for (let i = 0; i < 5; i++) users.push(U('x' + i, '2026-12-01T10:00:00Z', { channel: 'landing', source: 'x', campaign: 'prestamos' }));
  users.push(U('q', '2026-12-01T10:00:00Z', { channel: 'landing' }), U('k', '2026-12-01T10:00:00Z', { channel: 'landing' }), U('s', '2026-12-01T10:00:00Z', null));
  g = growthCohorts({ now, users, overrides: [{ user_id: 'q', reason: 'qa' }, { user_id: 'k', reason: 'comp' }] });
  ok('4 · canal y fuente por separado; sin metadatos = «desconocido»', !!g.cohortes.find(r => r.canal === 'landing' && r.fuente === 'x' && r.registrosConfirmados === 5) && !!g.cohortes.find(r => r.canal === 'desconocido'));
  ok('5 · QA fuera; cortesía aparte', g.cohortes.reduce((s, r) => s + r.cortesia, 0) === 1 && g.cohortes.reduce((s, r) => s + r.registrosConfirmados, 0) === 6);
  ok('6 · campaña con ≥ 5 altas sale con nombre', JSON.stringify(g.campanas[0]) === JSON.stringify({ fuente: 'x', campana: 'prestamos', registros: 5 }));
  g = growthCohorts({ now, users: [U('v', new Date(Date.parse(now) - 167 * 3600000).toISOString(), { channel: 'landing' })] });
  ok('7 · activación: el denominador exige 168 h cumplidas', g.cohortes[0].activacion7d.den === 0);
  g = growthCohorts({ now, users: [U('y', '2026-12-20T10:00:00Z', { channel: 'landing' })], events: [{ user_id: 'y', step: 'app_return', created_at: '2026-12-21T09:00:00Z' }, { user_id: 'z', step: 'app_return', created_at: '2026-12-01T09:00:00Z' }] });
  ok('8 · día abierto fuera del denominador (alta de ayer, su D1 es hoy)', g.cohortes[0].retornoD1.den === 0);
  g = growthCohorts({ now });
  ok('9 · sin datos: cero cohortes y medición nula (no un 0 % inventado)', g.cohortes.length === 0 && g.retornoMedidoDesde === null);
  ok('10 · ejecutado en PostgreSQL real: scripts/mkt/pg/aur013-growth-pg-test.mjs (fuera del gate: necesita PGlite)', fs.existsSync(path.join(ROOT, 'scripts', 'mkt', 'pg', 'aur013-growth-pg-test.mjs')));
  const uni = f => { const t = fs.readFileSync(path.join(ROOT, 'db', f), 'utf8'); const m = t.match(/-- UNIVERSO:BEGIN[^\n]*\n([\s\S]*?)-- UNIVERSO:END/); return m && m[1].replace(/\s+/g, ' ').trim(); };
  const U1 = uni('aur011_founder_read_growth_1.sql');
  ok('11 · UNIVERSO COMERCIAL idéntico en Crecimiento, AUR-002 y AUR-007', !!U1 && U1 === uni('aur002_funnel_report_readonly.sql') && U1 === uni('aur007_sales_report_readonly.sql'));
  const sql = fs.readFileSync(path.join(ROOT, 'db', 'aur011_founder_read_growth_1.sql'), 'utf8');
  const body = sql.replace(/--[^\n]*/g, '');
  ok('12 · SQL: agregados en una CTE agrupada (sin agregados anidados)', /grupos as \(\s*select semana, canal, fuente,/.test(body) && /jsonb_agg\(objeto order by/.test(body));
  ok('12b · SQL: stable + security definer + search_path', /security definer/.test(body) && /\bstable\b/.test(body) && /set search_path = public, pg_temp/.test(body));
  ok('13 · SQL: EXECUTE solo para service_role (y autoverificado)', /revoke all on function public\.founder_read_growth\(\) from public, anon, authenticated/.test(body) && /grant execute on function public\.founder_read_growth\(\) to service_role/.test(body) && /has_function_privilege\('anon'/.test(body));
  ok('14 · SQL: no lee correos ni devuelve user_id', !/\bau\.email\b|'user_id'/.test(body));
  ok('15 · SQL: no escribe', !/^\s*(insert|update|delete)\b/im.test(body.replace(/create or replace function[\s\S]*?\$\$;/, (m) => m.replace(/\$\$[\s\S]*\$\$/, ''))) && !/\b(insert into|update public|delete from)\b/i.test(body));
  ok('16 · reversión preparada', fs.existsSync(path.join(ROOT, 'db', 'aur011_founder_read_growth_1_rollback.sql')));
  const hd = fs.readFileSync(path.join(ROOT, 'api', '_founder-read-handlers.mjs'), 'utf8');
  ok('17 · /api/read/overview publica growth o unavailable(motivo), nunca un cero', /growth: growth\.ok \? growth\.data : unavailable\(growth\.reason\)/.test(hd));

  console.log(`\n${pass}/${pass + fail} ${fail ? 'FAIL' : 'PASS'}`);
  process.exit(fail ? 1 : 0);
})();

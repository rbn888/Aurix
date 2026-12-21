'use strict';
// AURIX-AUR011-GROWTH-harness — cohortes de crecimiento para Founder Platform (AUR-011)
// CONTRATO: la referencia scripts/mkt/growth-cohorts.mjs (gemela de db/aur011_founder_read_growth_1.sql) separa
// canales y semanas en Europe/Madrid, excluye fundador y QA, aparta la cortesía, no cuenta cohortes inmaduras
// en los denominadores y nunca convierte «sin medición» en cero. Todos los datos son FICTICIOS.
const path = require('path'), fs = require('fs');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const ROOT = path.join(__dirname, '..');
const U = (id, created, channel) => ({ id, created_at: created, email_confirmed_at: created, acquisition: channel ? { channel } : undefined });
(async () => {
  const { growthCohorts } = await import(path.join(ROOT, 'scripts', 'mkt', 'growth-cohorts.mjs'));
  console.log('AURIX-AUR011-GROWTH\n');
  const now = '2026-12-21T12:00:00Z';
  const users = [
    U('a', '2026-11-02T09:00:00Z', 'herramientas'), U('b', '2026-11-03T09:00:00Z', 'herramientas'),
    U('c', '2026-11-04T09:00:00Z', 'landing'), U('f', '2026-11-04T09:00:00Z', 'landing'), U('q', '2026-11-04T09:00:00Z', 'landing'),
    U('k', '2026-11-05T09:00:00Z', 'landing'), U('n', '2026-12-20T09:00:00Z', null),
    U('m', '2026-11-08T23:30:00Z', 'landing'), // domingo 23:30 UTC = lunes 00:30 en Madrid → semana siguiente
    { id: 'z', created_at: '2026-11-04T09:00:00Z', email_confirmed_at: null },
  ];
  const overrides = [{ user_id: 'f', reason: 'founder' }, { user_id: 'q', reason: 'qa' }, { user_id: 'k', reason: 'comp' }];
  const snapshots = [{ user_id: 'a', ts: '2026-11-02T10:00:00Z', asset_count: 2, total_value_usd: 100 }, { user_id: 'b', ts: '2026-11-20T10:00:00Z', asset_count: 1, total_value_usd: 50 },
    { user_id: 'c', ts: '2026-11-04T10:00:00Z', asset_count: 0, total_value_usd: 0 }];
  const events = [{ user_id: 'a', step: 'first_intel_shown', created_at: '2026-11-02T10:05:00Z' }, { user_id: 'b', step: 'first_intel_shown', created_at: '2026-11-03T10:00:00Z' },
    { user_id: 'a', step: 'app_return', created_at: '2026-11-03T08:00:00Z' }, { user_id: 'b', step: 'app_return', created_at: '2026-11-09T08:00:00Z' }];
  const subscriptions = [{ user_id: 'a', provider: 'stripe', trial_start: '2026-11-02T11:00:00Z' }];
  const payments = [{ user_id: 'a', provider: 'stripe', livemode: true, plan: 'premium', amount_paid_cents: 799, payment_intent_id: 'pi_x' },
    { user_id: 'b', provider: 'stripe', livemode: false, plan: 'premium', amount_paid_cents: 799, payment_intent_id: 'pi_t' }];
  const g = growthCohorts({ now, users, overrides, snapshots, events, subscriptions, payments });
  const row = (s, c) => g.cohortes.find(r => r.semana === s && r.canal === c);
  const h = row('2026-11-02', 'herramientas'), l = row('2026-11-02', 'landing');
  ok('1 · cohortes por semana (lunes) y canal', !!h && !!l && h.registrosConfirmados === 2, JSON.stringify(g.cohortes.map(r => r.semana + '/' + r.canal)));
  ok('2 · fundador y QA fuera; sin confirmar fuera', l.registrosConfirmados === 1);
  ok('3 · cortesía contada aparte, no en el embudo', l.cortesia === 1 && l.activacion7d.den === 1);
  ok('4 · activación = posición Y análisis en ≤ 7 días (b tarda 18 días en su posición)', h.activacion7d.num === 1 && h.activacion7d.den === 2 && h.primeraPosicion === 2);
  ok('5 · una posición vacía no cuenta como primera posición', l.primeraPosicion === 0);
  ok('6 · primer cobro solo LIVE (el de TEST no cuenta)', h.primerCobro === 1 && h.prueba === 1);
  // La medición de app_return empieza el 03-11: «a» (alta 02-11) queda fuera; «b» vuelve el día 6 → D1 no, D7 sí.
  ok('7 · retorno D1/D7 con num/den y solo altas posteriores al inicio de la medición', g.retornoMedidoDesde === '2026-11-03' && h.retornoD1.num === 0 && h.retornoD1.den === 1 && h.retornoD7.num === 1 && h.retornoD7.den === 1, JSON.stringify([h.retornoD1, h.retornoD7]));
  const n = g.cohortes.find(r => r.canal === 'desconocido');
  ok('8 · cohorte inmadura (1 día): fuera de los denominadores de 7 y 30 días', n && n.activacion7d.den === 0 && n.retornoD7.den === 0 && n.retornoD30.den === 0 && n.retornoD1.den === 1);
  ok('9 · sin canal declarado → «desconocido», nunca inventado', !!n);
  ok('10 · semana calculada en Europe/Madrid (domingo 23:30 UTC = lunes local)', !!row('2026-11-09', 'landing'));
  const empty = growthCohorts({ now, users, overrides, snapshots, events: events.filter(e => e.step !== 'app_return'), subscriptions, payments });
  ok('11 · sin medición de retorno → denominador 0 y fecha nula (no un 0 % inventado)', empty.retornoMedidoDesde === null && empty.cohortes.every(r => r.retornoD1.den === 0 && r.retornoD7.den === 0));

  const sql = fs.readFileSync(path.join(ROOT, 'db', 'aur011_founder_read_growth_1.sql'), 'utf8');
  const body = sql.replace(/--[^\n]*/g, '');
  ok('12 · SQL: stable + security definer + search_path', /security definer/.test(body) && /\bstable\b/.test(body) && /set search_path = public, pg_temp/.test(body));
  ok('13 · SQL: EXECUTE solo para service_role (y autoverificado)', /revoke all on function public\.founder_read_growth\(\) from public, anon, authenticated/.test(body) && /grant execute on function public\.founder_read_growth\(\) to service_role/.test(body) && /has_function_privilege\('anon'/.test(body));
  ok('14 · SQL: no lee correos ni devuelve user_id', !/\bau\.email\b|'user_id'/.test(body));
  ok('15 · SQL: no escribe', !/^\s*(insert|update|delete)\b/im.test(body.replace(/create or replace function[\s\S]*?\$\$;/, (m) => m.replace(/\$\$[\s\S]*\$\$/, ''))) && !/\b(insert into|update public|delete from)\b/i.test(body));
  ok('16 · reversión preparada', fs.existsSync(path.join(ROOT, 'db', 'aur011_founder_read_growth_1_rollback.sql')));
  const hd = fs.readFileSync(path.join(ROOT, 'api', '_founder-read-handlers.mjs'), 'utf8');
  ok('17 · /api/read/overview publica growth o unavailable(motivo), nunca un cero', /growth: growth\.ok \? growth\.data : unavailable\(growth\.reason\)/.test(hd));

  console.log(`\n${pass}/${pass + fail} ${fail ? 'FAIL' : 'PASS'}`);
  process.exit(fail ? 1 : 0);
})();

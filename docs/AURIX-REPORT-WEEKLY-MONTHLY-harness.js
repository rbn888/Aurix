'use strict';
// AURIX-REPORT-WEEKLY-MONTHLY-harness — v883 (diseño aprobado por la revisión financiera previa)
// CONTRATO: el informe sólo publica la rentabilidad con valid && coversNominal && datos frescos (si no, «aún no
// certificada», nunca 0); valor A→B y capital añadido/retirado SÓLO con esa rentabilidad; los cambios son las
// mismas filas de «Qué ha cambiado» de ESA ventana; semanal desde el DOMINGO (v924), mensual la semana tras el 27;
// Premium lo lee y un Free CONFIRMADO recibe una muestra SIN cifras; con contenido, una vez por periodo. v924: el
// reparto se cuenta «antes → ahora» con las MISMAS guardas que Intelligence (par coherente o nada).
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const NOW = Date.now();
const cx = { Date, Math, Number, String, JSON, st: { perf: null, stale: false, rows: [] } };
vm.createContext(cx);
vm.runInContext(`
  function _aurixInvestablePerformance() { return st.perf; }
  function _aurixIntelContext() { return {}; } function _intv4ReadShown() { return []; }
  function _aurixIntelligenceCore() { return {}; } function _aurixTodayDataStale() { return st.stale; }
  function _intv4FindingRows(core, opts) { st.lastOpts = opts; return st.rows; }
  const _AURIX_FACT_FAMILY = { PERFORMANCE: 'performance' };
  function _aurixDriftClaimCoherent(f) { return !(f.values && f.values.incoherent); }
  function _intv4PctPair(a, b) { return (a == null || b == null || a === b) ? null : { a: a + '%', b: b + '%' }; }
  function _intv5CatLabel(c) { return 'L:' + c; } function _intv4AsOf() { return ''; } function t(k) { return k; }
` + ['_aurixReportYmd', '_aurixReportPeriods', 'aurixBuildReport'].map(fnSrc).join('\n'), cx);
const B = k => vm.runInContext(`aurixBuildReport(${JSON.stringify(k)})`, cx);
const P = o => Object.assign({ valid: true, coversNominal: true, returnPct: 1.84, startAt: NOW - 7 * 864e5, endAt: NOW - 3600e3, startValue: 100, endValue: 112, netFlow: 10, fallbackReason: null }, o || {});
console.log('AURIX-REPORT-WEEKLY-MONTHLY\n');
cx.st.perf = P();
let r = B('week');
ok('1 · certificada: % + valor A→B + capital (los tres del MISMO owner)', r.certified && r.returnPct === 1.84 && r.startValue === 100 && r.endValue === 112 && r.netFlow === 10 && r.range === '7d');
cx.st.perf = P({ coversNominal: false }); r = B('week');
ok('2 · sin cubrir la ventana nominal: no se certifica y no se publica ninguna cifra', !r.certified && r.returnPct === null && r.startValue === null && r.netFlow === null);
cx.st.perf = P({ endAt: NOW - 3 * 864e5 }); r = B('week');
ok('3 · datos viejos (> 6 h): no se certifica', !r.certified && r.returnPct === null);
cx.st.perf = P(); cx.st.stale = true; r = B('week'); cx.st.stale = false;
ok('4 · Core rancio: no se certifica', !r.certified);
cx.st.perf = P({ valid: false, fallbackReason: 'awaiting_capital_flows' }); r = B('month');
ok('5 · esperando la sincronización: se marca «en espera», no se congela como cero', !r.certified && r.waiting === true && r.returnPct === null && r.range === '30d');
cx.st.perf = P(); cx.st.rows = [{ f: { window: { range: '7d' } }, txt: 'A' }, { f: { window: { range: '1y' } }, txt: 'B' }, { f: { window: { range: '7d' } }, txt: 'C' }];
r = B('week');
ok('6 · cambios = sólo los de ESA ventana (un hecho de 1 año no entra en el semanal)', JSON.stringify(r.changes) === '["A","C"]', JSON.stringify(r.changes));
cx.st.rows = [{ f: { family: 'performance', window: { range: '7d' } }, txt: 'R' }, { f: { family: 'exposure', window: { range: '7d' } }, txt: 'E' }];
r = B('week');
ok('6b · sin hechos de rentabilidad en «cambios» (los publica la cabecera con su guarda)', JSON.stringify(r.changes) === '["E"]', JSON.stringify(r.changes));
cx.st.rows = [{ f: { family: 'x', materiality: 0.2, window: { range: '7d' } }, txt: 'menor' }, { f: { family: 'x', materiality: 0.9, window: { range: '7d' } }, txt: 'mayor' }];
r = B('week');
ok('6d · «lo que MÁS ha cambiado»: ordenado por materialidad', JSON.stringify(r.changes) === '["mayor","menor"]', JSON.stringify(r.changes));
ok('6c · del conjunto COMPLETO (lo ya visto en Intelligence también es un cambio del periodo)', cx.st.lastOpts && cx.st.lastOpts.all === true);
const per = d => vm.runInContext(`_aurixReportPeriods(${+d})`, cx);
const thu = new Date(2026, 11, 3), dec4 = new Date(2026, 11, 4), dec27 = new Date(2026, 11, 27), jan2 = new Date(2027, 0, 2), jan5 = new Date(2027, 0, 5);
ok('7 · semana = desde el DOMINGO (jueves 3-dic ⇒ semana del domingo 29-nov; domingo 6-dic ⇒ la suya)', per(thu).week.id === 'w2026-11-29' && per(new Date(2026, 11, 6)).week.id === 'w2026-12-06' && per(new Date(2026, 11, 5)).week.id === 'w2026-11-29');
ok('8 · mensual: abierto la semana tras el 27 (27-dic, 2-ene y 3-dic sí; 5-ene y 4-dic no)',
  per(dec27).month.open === true && per(jan2).month.open === true && per(jan2).month.id === 'm2026-12' && per(jan5).month.open === false && per(thu).month.open === true && per(dec4).month.open === false);
const due = fnSrc('_aurixReportDue');
const tier = fnSrc('_aurixReportTier');
ok('9 · Premium confirmado o Free CONFIRMADO (owner de tres estados), con cartera, sin ver y CON contenido',
  /_aurixEntLoaded\(\) && hasAurixPremiumAccess\(\)\) return 'premium'/.test(tier) && /_wsPremiumShell\(\) === false\) return 'free'/.test(tier) && /if \(!tier\) return null;/.test(due)
  && /assets\.length/.test(due) && /!!s\.map\[id\]/.test(due) && /has: !!\(r\.certified \|\| r\.changes\.length\)/.test(due));
ok('9b · transición: el informe de LUNES ya visto de esta semana no se vuelve a anunciar', /k\[0\] === 'w' && k > id/.test(due));
const tz = fnSrc('_aurixOpenReportTeaser');
ok('9c · la muestra Free no publica NINGUNA cifra del informe y lleva al paywall canónico', !/returnPct|startValue|endValue|netFlow|moves|changes/.test(tz) && /openAurixPremiumModal\(\{ source: 'weekly-report:'/.test(tz));
ok('10 · abrirlo CON contenido lo marca visto; en espera de sincronización no quema el periodo', /if \(!r\.waiting && \(r\.certified \|\| r\.changes\.length\)\) _aurixReportMarkSeen\(period\.id\);/.test(fnSrc('aurixOpenReport')));
ok('10b · sin cambios no se afirma «no hubo cambios»', !/rpt_no_changes/.test(fnSrc('aurixOpenReport')));
ok('11 · el owner publica netFlow con los MISMOS flujos que neutraliza (aditivo)', /out\.netFlow = \+flows\.reduce\(\(acc, f\) => acc \+ f\.amount, 0\)\.toFixed\(2\);/.test(app) && /flowCount: 0, netFlow: null,/.test(app));
ok('12 · nunca «ganancia»: valor «pasó de… a…» y capital aparte (es/en)', /rpt_value:\s*\(a, b\) => `Tu patrimonio invertible pasó de/.test(app) && /rpt_flow_in:\s*x => `Capital neto añadido en el periodo/.test(app) && !/rpt_[a-z_]+:[^\n]*(ganancia|beneficio|ganaste|profit)/i.test(app));
cx.st.perf = P();
cx.st.rows = [
  { f: { family: 'exposure', materiality: 0.9, semanticKey: 'exposure_drift_crypto_7d', values: { category: 'crypto', startPct: 80.4, endPct: 50.3 }, window: { range: '7d' } }, txt: 'X1' },
  { f: { family: 'exposure', materiality: 0.8, semanticKey: 'exposure_drift_crypto_7d_b', values: { category: 'crypto', startPct: 70, endPct: 60 }, window: { range: '7d' } }, txt: 'X2' },
  { f: { family: 'liquidity', materiality: 0.7, semanticKey: 'cash_drift_liquidity_7d', values: { startPct: 4.7, endPct: 12.3 }, window: { range: '7d' } }, txt: 'X3' },
  { f: { family: 'exposure', materiality: 0.6, semanticKey: 'exposure_drift_etf_7d', values: { category: 'etf', startPct: 10, endPct: 20, incoherent: true }, window: { range: '7d' } }, txt: 'X4' },
  { f: { family: 'concentration', materiality: 0.5, semanticKey: 'top_weight', values: {}, window: { range: '7d' } }, txt: 'X5' }];
r = B('week');
ok('13 · reparto «antes → ahora»: una fila por clase, sólo con par coherente, en orden de materialidad', JSON.stringify(r.moves.map(m => [m.label, m.a, m.b])) === JSON.stringify([['L:crypto', '80.4%', '50.3%'], ['rpt_cash', '4.7%', '12.3%']]), JSON.stringify(r.moves));
ok('13b · lo que no es reparto no se repite: se cuenta para remitir a Intelligence', r.more === 3 && r.changes.length === 3, JSON.stringify([r.more, r.changes]));
cx.st.rows = [];
ok('14 · el titular sale del SIGNO de la rentabilidad certificada, sin umbrales nuevos', /r\.returnPct > 0 \? 'up' : r\.returnPct < 0 \? 'down' : 'flat'/.test(fnSrc('aurixOpenReport')));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);

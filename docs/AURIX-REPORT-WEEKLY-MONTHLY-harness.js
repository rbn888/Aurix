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
  function _aurixIntelligenceCore() { return st.core || {}; }
  const _AURIX_CAUSAL_ROOT = { CATEGORY_MIX: 'category_mix', CASH_WEIGHT: 'cash_weight' }; function _aurixTodayDataStale() { return st.stale; }
  function _intv4FindingRows(core, opts) { st.lastOpts = opts; return st.rows; }
  const _AURIX_FACT_FAMILY = { PERFORMANCE: 'performance' };
  function _aurixDriftClaimCoherent(f) { return !(f.values && f.values.incoherent); }
  function _intv4PctPair(a, b) { return (a == null || b == null || a === b) ? null : { a: a + '%', b: b + '%' }; }
  function _intv5CatLabel(c) { return 'L:' + c; } function _intv4AsOf() { return ''; } function t(k) { return k; }
  var assets = []; function getDisplayName(a) { return a.name; } function formatBase(v) { return '€' + v; }
  function _intv21Pct(v) { return v + '%'; }
` + ['_aurixReportYmd', '_aurixReportPeriods', 'aurixBuildReport', '_aurixReportStory'].map(fnSrc).join('\n'), cx);
const B = k => vm.runInContext(`aurixBuildReport(${JSON.stringify(k)})`, cx);
const P = o => Object.assign({ valid: true, coversNominal: true, returnPct: 1.84, startAt: NOW - 7 * 864e5, endAt: NOW - 3600e3, startValue: 100, endValue: 112, netFlow: 10, externalFlowCount: 1, fallbackReason: null }, o || {});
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
ok('10b · sin cambios no se afirma «no hubo cambios» (sólo «reparto estable» con su guarda, test 17)', !/rpt_no_changes/.test(fnSrc('aurixOpenReport')));
ok('10c · es un informe: se lee y se cierra, sin remitir a Intelligence', !/switchTab\('intelligence'\)|data-rpt-go|rpt_more/.test(fnSrc('aurixOpenReport')));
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
ok('13b · con una deriva de reparto en la ventana NO se afirma «reparto estable» (aunque su par no sea coherente)', r.quiet === false);
cx.st.rows = [{ f: { family: 'exposure', materiality: 0.6, semanticKey: 'exposure_drift_etf_7d', values: { category: 'etf', startPct: 10, endPct: 20, incoherent: true }, window: { range: '7d' } }, txt: 'X4' }];
r = B('week');
ok('13c · deriva sin par coherente: ni barra ni «estable»', r.moves.length === 0 && r.quiet === false);
cx.st.rows = [{ f: { family: 'concentration', materiality: 0.5, semanticKey: 'top_weight', values: {}, window: { range: '7d' } }, txt: 'X5' }];
r = B('week');
ok('17 · sin PRUEBA medida de estabilidad, la ausencia de hallazgos NO es «reparto estable» (§5)', r.quiet === false);
const EV = { root: 'category_mix', range: '7D', startAt: NOW - 7 * 864e5, endAt: NOW - 3600e3 };
cx.st.core = { stabilityEvidence: [EV] }; r = B('week');
ok('17a · con la prueba del Core en ESTA ventana y sin deriva: «reparto estable»', r.quiet === true);
cx.st.core = { stabilityEvidence: [Object.assign({}, EV, { range: '30D' })] }; r = B('week');
ok('17c · una prueba de OTRA ventana no vale', r.quiet === false);
cx.st.core = { stabilityEvidence: [EV], dataAvailability: { gaps: [{ semanticKey: 'exposure_drift_crypto_7d' }] } }; r = B('week');
ok('17d · una categoría sin medir en la ventana (hueco de deriva) impide afirmarlo', r.quiet === false);
cx.st.core = { stabilityEvidence: [EV] };
cx.st.perf = P({ coversNominal: false }); r = B('week');
ok('17b · sin certificar no se afirma «reparto estable»', r.quiet === false);
cx.st.perf = P(); cx.st.core = null;
cx.st.rows = [];
ok('14 · el titular sale del SIGNO de la rentabilidad certificada, sin umbrales nuevos', /r\.returnPct > 0 \? 'up' : r\.returnPct < 0 \? 'down' : 'flat'/.test(fnSrc('aurixOpenReport')));
// ── LA NOTA: patrones por signos (test 15) y decisiones del registro (test 16) ──
const D = 864e5;
vm.runInContext(`assets = [
  { name: 'Apple', type: 'stock', qty: 5, transactions: [{ type: 'buy', qty: 3, ts: ${NOW - 60 * D} }, { type: 'buy', qty: 2, ts: ${NOW - 2 * D} }] },
  { name: 'Nvidia', type: 'stock', qty: 1, transactions: [{ type: 'buy', qty: 1, ts: ${NOW - 1 * D} }] },
  { name: 'Tesla', type: 'stock', qty: 0, transactions: [{ type: 'buy', qty: 4, ts: ${NOW - 90 * D} }, { type: 'sell', qty: 4, ts: ${NOW - 3 * D} }] },
  { name: 'MSCI', type: 'etf', qty: 6, transactions: [{ type: 'buy', qty: 10, ts: ${NOW - 90 * D} }, { type: 'sell', qty: 4, ts: ${NOW - 3 * D} }] },
  { name: 'Viejo', type: 'stock', qty: 2, transactions: [{ type: 'buy', qty: 2, ts: ${NOW - 90 * D} }] },
  { name: 'Cuenta', type: 'cash', qty: 900, transactions: [{ type: 'buy', qty: 900, price: 1, ts: ${NOW - 2 * D}, flowId: 'f' }] },
  { name: 'Piso', type: 'real_estate', qty: 1, transactions: [{ type: 'buy', qty: 1, ts: ${NOW - 2 * D} }] },
  { name: 'Apertura', type: 'stock', qty: 1, transactions: [{ type: 'buy', qty: 1, ts: ${NOW - 2 * D}, opening: true }] }]`, cx);
cx.st.rows = []; cx.st.perf = P();
r = B('week');
ok('16 · decisiones: nueva, reforzada, reducida y cerrada; fuera liquidez, inmueble, apertura y lo antiguo',
  JSON.stringify(r.acts) === JSON.stringify({ added: ['Nvidia'], raised: ['Apple'], trimmed: ['MSCI'], closed: ['Tesla'], rec: false }), JSON.stringify(r.acts));
vm.runInContext(`assets = [
  { name: 'Legado', type: 'stock', qty: 7, transactions: [{ type: 'buy', qty: 2, ts: ${NOW - 2 * D} }] },
  { name: 'Reabierta', type: 'stock', qty: 3, transactions: [{ type: 'buy', qty: 4, ts: ${NOW - 90 * D} }, { type: 'sell', qty: 4, ts: ${NOW - 40 * D} }, { type: 'buy', qty: 3, ts: ${NOW - 2 * D} }] }]`, cx);
r = B('week');
ok('16b · decide la cantidad al INICIO: posición antigua sin historial se refuerza; una cerrada que vuelve se incorpora',
  JSON.stringify(r.acts) === JSON.stringify({ added: ['Reabierta'], raised: ['Legado'], trimmed: [], closed: [], rec: false }), JSON.stringify(r.acts));
vm.runInContext(`t = function (k) { return (...a) => k + (a.length ? '(' + a.join('|') + ')' : ''); }`, cx);
const S = (perf, acts) => { cx.st.perf = perf; vm.runInContext('assets = ' + JSON.stringify(acts || []), cx); return vm.runInContext(`_aurixReportStory(aurixBuildReport('week'))`, cx); };
let n = S(P({ returnPct: 2, startValue: 100, endValue: 102, netFlow: 0, externalFlowCount: 0 }));
ok('15a · sube sin mover nada: titular «avance sin movimientos», todo del mercado, «no hiciste operaciones» y cierre tranquilo',
  n.lead === 'rpt_h_up_quiet(true)' && n.money[1] === 'rpt_a_mkt(€0|2%)' && n.acts[0] === 'rpt_d_none(true)' && n.close === 'rpt_c_quiet_up(true)', JSON.stringify(n));
n = S(P({ returnPct: -1.5, startValue: 100, endValue: 105, netFlow: 10 }));
ok('15b · TWR negativo y patrimonio arriba por aportar: NO atribuye el avance al capital (el signo del TWR no es el de B − A − capital)',
  n.lead === 'rpt_h_down_in(true)' && n.money[1] === 'rpt_a_in_down(€10|1.5%)' && n.close === 'rpt_c_in', JSON.stringify(n));
n = S(P({ returnPct: -1.5, startValue: 100, endValue: 95, netFlow: 3 }));
ok('15c · aportó y aun así acabó abajo: no atribuye, sólo yuxtapone', n.money[1] === 'rpt_a_in_down(€3|1.5%)', JSON.stringify(n));
n = S(P({ returnPct: 1, startValue: 100, endValue: 80, netFlow: -21 }));
ok('15d · retiró y bajó con TWR positivo: «descontando esa retirada», sin «la bajada se debe a»', n.lead === 'rpt_h_up_out(true)' && n.money[1] === 'rpt_a_out_up(€21|1%)' && n.acts[0] === 'rpt_d_none_flow(true)', JSON.stringify(n));
n = S(P({ returnPct: 3, startValue: 100, endValue: 101, netFlow: -2 }));
ok('15e · retiró y aun así acabó por encima', n.money[1] === 'rpt_a_out_up_held(€2|3%)', JSON.stringify(n));
n = S(P({ returnPct: 0.5, startValue: 100, endValue: 100.2, netFlow: 0, externalFlowCount: 0 }), [{ name: 'Nvidia', type: 'stock', qty: 1, transactions: [{ type: 'buy', qty: 1, ts: NOW - D }] }]);
ok('15f · operó sin capital nuevo: titular «con decisiones», patrimonio «se mantuvo», cierre «reorganizaste»',
  n.lead === 'rpt_h_up_act(true)' && n.money[0] === 'rpt_s_same(€100.2)' && n.acts[0] === 'rpt_d_added(Nvidia|1)' && n.close === 'rpt_c_act', JSON.stringify(n));
n = S(P({ coversNominal: false }), [{ name: 'Nvidia', type: 'stock', qty: 1, transactions: [{ type: 'buy', qty: 1, ts: NOW - D }] }]);
ok('15g · sin certificar: titular neutro, NINGUNA frase de dinero ni cierre, pero sí tus decisiones (son hechos)',
  n.lead === 'rpt_h_none(true)' && n.money.length === 0 && n.close === '' && n.acts.length === 1, JSON.stringify(n));
const many = ['A', 'B', 'C', 'D', 'E'].map(x => ({ name: x, type: 'stock', qty: 1, transactions: [{ type: 'buy', qty: 1, ts: NOW - D }] }));
n = S(P({ netFlow: 50 }), many);
ok('15h · una lista larga no se desborda: tres nombres y «N más»', n.acts[0] === 'rpt_d_added(A, B, Crpt_andrpt_n_more(2)|5)', JSON.stringify(n.acts));
n = S(P({ returnPct: 4.5, startValue: 1000, endValue: 545, netFlow: 0, externalFlowCount: 2 }));
ok('15j · entradas y salidas que se compensan NO son «sin movimientos» ni «sin intervenir»',
  n.lead === 'rpt_h_up_act(true)' && n.acts[0] === 'rpt_d_none_flow(true)' && n.close === 'rpt_c_mixed', JSON.stringify(n));
ok('15i · ningún patrón dice «ganancia»/«beneficio» ni da consejo', !/rpt_[a-z_]+:[^\n]*(ganancia|beneficio|deberías|te recomendamos|profit|you should|se debe a|dos motores|comes from)/i.test(app));
// ── v928 · informe mensual con la plantilla aprobada ──
const mon = fnSrc('_aurixOpenMonthlyReport');
ok('M1 · el mensual Premium abre la plantilla mensual (el semanal no cambia)', /if \(r\.kind === 'month'\) return _aurixOpenMonthlyReport\(period, r\);/.test(fnSrc('aurixOpenReport')));
ok('M2 · mismas cifras certificadas y mismas frases que el semanal (aurixBuildReport + _aurixReportStory)', /const s = _aurixReportStory\(r\);/.test(mon) && /const c = r\.certified/.test(mon));
ok('M3 · «es el propio mercado el que ha movido tu reparto» sólo con cero operaciones y CERO flujos de cualquier tipo', /r\.moves\.length && !nActs && !F && r\.flowAll === 0/.test(mon));
ok('M4 · la liquidez se cuenta sólo si es un colchón real (≥ 0,5 %)', /cash \/ inv < 0\.005/.test(fnSrc('_aurixMonthCash')));
ok('M5 · «Tus activos del mes» sale oculto y sólo se pinta con datos reales', /id="rptMovers" hidden/.test(mon) && /if \(!sec \|\| !pick\) return;/.test(mon));
ok('M6 · el mensual marca visto con las MISMAS reglas que el semanal', /if \(!r\.waiting && \(r\.certified \|\| r\.changes\.length\)\) _aurixReportMarkSeen\(period\.id\);/.test(mon));
const mv = fnSrc('_aurixMonthMoversLoad'), pk = fnSrc('_aurixMonthMoversPick'), cs = fnSrc('_aurixMonthCash');
ok('M7 · activos del mes: extremos en los bordes del mes (± días sin mercado) y TODOS los candidatos con dato', /_AURIX_RECON_MAX_GAP_DAYS/.test(mv) && /rows\.length === cands\.length/.test(mv));
ok('M8 · «subieron» sólo si alguno sube y ninguno baja; todo a 0 % tiene su texto neutro', /top\.pct > 0 && low\.pct >= 0/.test(pk) && /rpt_mv_flat/.test(pk));
ok('M9 · se dice que es PRECIO en su moneda, no tu ganancia', /rpt_mv_label:\s*'Variación del precio en el mes/.test(app));
ok('M10 · liquidez: con un precio sin cargar no se publica %; denominador = «Patrimonio hoy» certificado', /vals\.some\(x => !Number\.isFinite\(x\.v\)\)\) return null/.test(cs) && /r\.certified && r\.endValue > 0\) \? r\.endValue/.test(cs));
ok('M11 · «Ninguna» aportación ni retirada sólo con cero flujos de cualquier tipo', /r\.flowAll === 0 \? 'rpt_m_l_none'/.test(fnSrc('_aurixOpenMonthlyReport')));
ok('M12 · sin «colchón»: la liquidez se describe, no se le asigna un propósito', !/rpt_m_cash:[^\n]*colch/.test(app));
// ── v930 · tu plan del mes: los MISMOS hechos que Intelligence, mes explícito, sin presupuesto nada ──
vm.runInContext(fnSrc('_aurixReportPlanFacts'), cx);
ok('P1 · sin resolver de Intelligence o sin presupuesto ⇒ sin sección', JSON.stringify(vm.runInContext('_aurixReportPlanFacts(Date.now(), 2)', cx)) === '[]');
vm.runInContext(`var __mk = null; function aurixMainBudget(mk) { __mk = mk; return { status: 'ready' }; }
  function _intvBudFacts(b) { return [{ text: 'A' }, { text: 'B' }, { text: 'C' }]; }`, cx);
const pf = vm.runInContext(`_aurixReportPlanFacts(new Date(2026, 11, 20).getTime(), 2)`, cx);
ok('P2 · pide el presupuesto con el MES explícito del informe y recorta a N hechos', JSON.stringify(pf) === '["A","B"]' && vm.runInContext('__mk', cx) === '2026-12');
vm.runInContext(`aurixMainBudget = function () { return { status: 'loading' }; }`, cx);
ok('P3 · presupuesto cargando ⇒ nada (no se adivina)', JSON.stringify(vm.runInContext('_aurixReportPlanFacts(Date.now(), 2)', cx)) === '[]');
ok('P4 · el informe no calcula nada del plan: sólo coloca hechos de _intvBudFacts', !/totals\.|plannedSaving|saveRate/.test(fnSrc('_aurixReportPlanFacts')));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);

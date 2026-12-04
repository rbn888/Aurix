'use strict';
// AURIX-WS-NO-EXAMPLES-harness — v884 (sustituye a AURIX-DEMO-DATES, cuyo ejemplo ya no existe)
// CONTRATO: las plantillas de Espacio nacen VACÍAS — el usuario no tiene que borrar datos que no son suyos —
// y ninguna se rotula «Ejemplo». Las calculadoras (interés compuesto, préstamo) conservan valores de partida.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-WS-NO-EXAMPLES — v884\n');
const c = { _WS_PROJ_CONV: { EFFECTIVE: 'effective' } }; vm.createContext(c);
['_wsJournalDefaults', '_wsReDefaults', '_wsReceivablesDefaults', '_wsAssetPricesDefaults', '_wsBudgetDefaults', '_wsToolDefaults'].forEach(n => vm.runInContext(fnSrc(n), c));
const run = e => vm.runInContext(e, c);
ok('1 · Diario de operaciones: sin operaciones', run('_wsJournalDefaults().trades.length') === 0 && run('_wsJournalDefaults().currency') === 'EUR');
ok('2 · Portfolio inmobiliario: sin inmuebles', run('_wsReDefaults().properties.length') === 0);
ok('3 · Control de cobros: sin cobros', run('_wsReceivablesDefaults().items.length') === 0);
ok('4 · Precios de activos: sin filas', run('_wsAssetPricesDefaults().rows.length') === 0);
ok('5 · Presupuesto: todas las cifras a cero', Object.values(run('_wsBudgetDefaults()')).every(v => v === 0));
ok('6 · ya no existe ningún generador de ejemplos', !/function _ws(ReDemo|RecvDemo|ApDemo)\(|tr_seed\d|'pr_d\d'|'rc_d\d'|'ap_d\d'/.test(app));
ok('7 · el inmobiliario vacío no pinta tarjetas de demostración', !/is-premium-preview/.test(fnSrc('_renderRealEstateTool')) && /wsre-empty-hint is-clean/.test(fnSrc('_renderRealEstateTool')));
ok('8 · ninguna plantilla se rotula «Ejemplo»', /const _WS_SAMPLE_TOOLS = Object\.freeze\(\[\]\);/.test(app));
ok('9 · las calculadoras conservan sus valores de partida', run('_wsToolDefaults().initial') === 1000);
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

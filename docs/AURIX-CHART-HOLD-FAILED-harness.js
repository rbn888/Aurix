'use strict';
// AURIX-CHART-HOLD-FAILED-harness — v875 · P0-03 (PAN-M-01/02/03, PAN-W-03, IDI-01).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
function fn(name) { const s = 'function ' + name + '('; const i = src.indexOf(s); if (i < 0) throw new Error('missing ' + name);
  let k = src.indexOf('{', i), d = 0; for (; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return src.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-CHART-HOLD-FAILED — v875 · P0-03\n');
const curve = 'C14,26 24,31 38,23';
ok('a el esqueleto de carga ya no dibuja una curva que parezca datos (app + markup)', src.indexOf(curve) < 0 && idx.indexOf(curve) < 0 && /M0,24 L100,24/.test(src) && /M0,24 L100,24/.test(idx));
const sync = fn('_aurixChartHoldSyncFailed');
ok('b historia fallida ⇒ aviso + «Reintentar» en cada retención visible', /_aurixBackendSnapshotsState === 'failed'/.test(sync) && /wsc-hold-retry/.test(sync) && /role', 'status'/.test(sync));
ok('c «Reintentar» relanza la MISMA lectura (sin esperar al temporizador)', /clearTimeout\(_aurixBackendHydrateRetryTimer\)/.test(sync) && /_aurixHydrateBackendSnapshots\('manual_retry'\)/.test(sync));
ok('d al cargar o llegar la historia el aviso se retira solo', /if \(!failed\) \{ if \(box\) box\.remove\(\);/.test(sync));
ok('e cada cambio de estado de la lectura sincroniza el aviso', /function _aurixSetBackendSnapshotsState\(s\) \{[^\n]*_aurixChartHoldSyncFailed\(\)/.test(src));
ok('f una retención nueva nace ya sincronizada', /_aurixChartHoldSkeleton[\s\S]{0,900}_aurixChartHoldSyncFailed\(\)/.test(src));
ok('g textos es/en y repintado al cambiar de idioma', /chartHoldFailed:          'No hemos podido cargar tu evolución\.'/.test(src) && /chartHoldFailed:          "We couldn't load your history\."/.test(src) && /querySelectorAll\('\.wsc-hold-failed'\)\.forEach\(b => b\.remove\(\)\)/.test(src));
ok('h CSS: el aviso es pulsable y oculta nota lenta y esqueleto', /\.wsc-hold\.is-failed \.wsc-hold-slow,\n\.wsc-hold\.is-failed \.chart-loading-skin__line \{ display: none; \}/.test(css) && /\.wsc-hold-failed \{[\s\S]{0,300}pointer-events: auto/.test(css));
ok('i rango más largo que la historia ⇒ un solo estado «Datos desde el dd/mm»', /t\('chartDataSince'\)\(d\)/.test(fn('_aurixHistoryPresentationBadge')));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-RANGES-HISTORY-harness — v913 · H3 · rangos sin historia nueva atenuados; fechas de compra; editar no borra
// ═════════════════════════════════════════════════════════════════
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-RANGES-HISTORY — rangos e historia\n');
const NOW = Date.UTC(2026, 11, 9, 12);
const run = (days, recon) => { const c = { Number, Date, Math, Array, categoryHistory: Array.from({ length: 10 }, (_, i) => ({ ts: NOW - days * 864e5 * (1 - i / 9), total: 1 })), _aurixReconCache: recon || null };
  vm.createContext(c); vm.runInContext((app.match(/const _AURIX_RANGE_PREV_MS = [^;]+;/) || [''])[0] + '\n' + fnSrc('_aurixRangeEarliestTs') + '\n' + fnSrc('_aurixRangeUnavailable') + '; this.U = _aurixRangeUnavailable;', c);
  return ['7d', '30d', '1y', 'all'].map(r => c.U(r, NOW) ? r + '✗' : r + '✓').join(' '); };
ok('3 días: 30D y 1A no añaden nada (iguales que 7D)', run(3) === '7d✓ 30d✗ 1y✗ all✓', run(3));
ok('12 días: sólo 1A', run(12) === '7d✓ 30d✓ 1y✗ all✓', run(12));
ok('medio día: 7D tampoco', run(0.5) === '7d✗ 30d✗ 1y✗ all✓');
ok('45 días: todos', run(45) === '7d✓ 30d✓ 1y✓ all✓');
ok('la historia reconstruida (v901) cuenta: 3 días reales + 200 reconstruidos ⇒ todos', run(3, { state: 'ready', series: [{ ts: NOW - 200 * 864e5 }] }) === '7d✓ 30d✓ 1y✓ all✓');
ok('la fuente es la MISMA que dibuja el gráfico (fotos del servidor incluidas)', (() => { const c = { Number, Date, Math, Array, categoryHistory: [{ ts: NOW - 864e5, total: 1 }], _aurixReconCache: null, _aurixHistorySourceForDisplay: () => [{ ts: NOW - 90 * 864e5, total: 1 }, { ts: NOW, total: 1 }] }; vm.createContext(c); vm.runInContext((app.match(/const _AURIX_RANGE_PREV_MS = [^;]+;/) || [''])[0] + '\n' + fnSrc('_aurixRangeEarliestTs') + '\n' + fnSrc('_aurixRangeUnavailable') + '; this.U = _aurixRangeUnavailable;', c); return !c.U('30d', NOW) && !c.U('1y', NOW); })());
ok('sin historia: nada se atenúa (lo cubre el esqueleto)', (() => { const c = { Number, Date, Math, Array, categoryHistory: [], _aurixReconCache: null }; vm.createContext(c); vm.runInContext((app.match(/const _AURIX_RANGE_PREV_MS = [^;]+;/) || [''])[0] + '\n' + fnSrc('_aurixRangeEarliestTs') + '\n' + fnSrc('_aurixRangeUnavailable') + '; this.U = _aurixRangeUnavailable;', c); return !c.U('30d', NOW); })());
ok('el rango activo nunca se atenúa y un atenuado no responde al clic', /const off = r !== activeRange && _aurixRangeUnavailable\(r, now\);/.test(fnSrc('_aurixSyncRangeAvailability')) && /if \(btn\.classList\.contains\('is-unavailable'\)\) return;/.test(app));
ok('escritorio y móvil sincronizan', /function updateChart\(animate = false\) \{\n  _aurixSyncRangeAvailability\(\);/.test(app) && /try \{ _aurixSyncRangeAvailability\(\); \} catch \(_\) \{\}   \/\/ v913 · H3 \(paridad móvil\)/.test(app));

console.log('\nfechas:');
ok('el formulario de operación tiene fecha opcional', /id="txExecDate"/.test(html));
ok('editar con ✎ CONSERVA los campos que no se editan (execDate, rec, flowId, mkt…)', /const orig = asset\.transactions\[_editingTxIndex\];\s*const edited = Object\.assign\(\{\}, orig, \{/.test(app));
ok('…y la fecha se valida (nunca futura) antes de guardar', /const _txDate = _txDateRaw \? _aurixValidExecDate\(_txDateRaw\) : null;\s*if \(_txDateRaw && !_txDate\)/.test(app));
ok('una operación nueva guarda su fecha', /addTransaction\(_txAssetId, txTypeHidden\.value, qty, price, _txDate\);/.test(app) && /if \(execDate\) tx\.execDate = execDate;/.test(fnSrc('addTransaction')));
ok('sin invitación en el gráfico (el founder: no es su sitio; y la revisión: prometía de más)', !/chartAddDatesCta|data-aurix-dates-cta/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

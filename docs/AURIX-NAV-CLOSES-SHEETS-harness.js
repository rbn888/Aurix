'use strict';
// AURIX-NAV-CLOSES-SHEETS-harness — v887
// CONTRATO: tocar la barra inferior cierra las hojas transitorias abiertas (alta, aumentar, reducir,
// operación, gestionar, Premium, búsqueda) y navega (revisión 04-12). Sólo las abiertas, cada una por su
// propio cierre; el onboarding y los diálogos de confirmación no se tocan.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-NAV-CLOSES-SHEETS — v887\n');
const ov = open => ({ classList: { contains: c => c === 'open' && open } });
const called = [];
const cx = { called, window: { closeAurixPremiumModal: () => called.push('premium') },
  modalOverlay: ov(true), addOverlay: ov(false), reduceOverlay: ov(true), txOverlay: ov(false),
  document: { getElementById: id => id === 'assetManageOverlay' ? ov(true) : null },
  closeModal: () => called.push('modal'), closeAddModal: () => called.push('add'), closeReduceModal: () => called.push('reduce'),
  closeTxModal: () => called.push('tx'), closeAssetManage: () => called.push('manage') };
vm.createContext(cx);
vm.runInContext(fnSrc('_aurixCloseTransientSheets'), cx);
cx._aurixCloseTransientSheets();
ok('1 · cierra SÓLO las abiertas (alta, reducir, gestionar) y el Premium (que ya ignora si está cerrado)', JSON.stringify(called) === JSON.stringify(['modal', 'reduce', 'manage', 'premium']), called);
const src = fnSrc('_aurixCloseTransientSheets');
ok('2 · no toca onboarding ni confirmaciones', !/onboarding|aurixConfirm|wsConfirmModal/i.test(src));
const h = app.slice(app.indexOf("document.querySelectorAll('#bottomNav .item[data-tab]').forEach(el => {\n  el.addEventListener('click', () => {\n    const tab = el.dataset.tab;\n    _aurixCloseTransientSheets();"));
ok('3 · el toque en la barra cierra ANTES de navegar, y fuera de «Buscar» cierra también la búsqueda', h.length > 0 && /_aurixCloseTransientSheets\(\);[\s\S]{0,400}if \(tab === 'search'\) \{ openGlobalSearch\(\); return; \}\s*try \{ closeGlobalSearch\(\); \} catch \(_\) \{\}[\s\S]{0,300}switchTab\(tab\);/.test(h.slice(0, 1200)));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

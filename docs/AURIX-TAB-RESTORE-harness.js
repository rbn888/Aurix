'use strict';
// AURIX-TAB-RESTORE-harness — v874 · 2.7: al recargar, la misma pestaña (sessionStorage, sólo el nombre).
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function fn(name) { const s = 'function ' + name + '('; const i = src.indexOf(s); if (i < 0) throw new Error('missing ' + name);
  let k = src.indexOf('{', i), d = 0; for (; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return src.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c, info) { if (c) { pass++; console.log('  ✓ ' + n + (info ? '  [' + info + ']' : '')); } else { fail++; console.log('  ✗ ' + n + (info ? '  [' + info + ']' : '')); } }
console.log('AURIX-TAB-RESTORE — v874 · 2.7\n');
ok('a _applyTab guarda SÓLO el nombre de la pestaña en sessionStorage', /currentTab = tab;\n[^\n]*\n[^\n]*\n  try \{ sessionStorage\.setItem\(_AURIX_TAB_RESTORE_KEY, tab\); \} catch \(_\) \{\}/.test(fn('_applyTab')));
ok('b se restaura al terminar el arranque, una vez', /_aurixHideLoader\(\);\n    try \{ setTimeout\(_aurixRestoreTabAfterBoot, 0\); \} catch \(_\) \{\}/.test(fn('_aurixMaybeFinishBoot')));
ok('c sólo pestañas conocidas', /_AURIX_TAB_RESTORABLE = \['market', 'intelligence', 'workspace'\]/.test(src));
function run(o) {
  const calls = [];
  const sb = { _aurixTabRestoreDone: false, _AURIX_TAB_RESTORE_KEY: 'k', _AURIX_TAB_RESTORABLE: ['market', 'intelligence', 'workspace'],
    currentTab: o.cur || 'home', sessionStorage: { getItem: () => o.saved },
    document: { body: { classList: { contains: c => c === 'modal-open' && !!o.modal } }, getElementById: () => (o.onb ? { classList: { contains: () => true } } : null) },
    switchTab: t => calls.push(t) };
  vm.createContext(sb); vm.runInContext(fn('_aurixRestoreTabAfterBoot').replace('function _aurixRestoreTabAfterBoot', 'var f = function') + '; f(); f();', sb);
  return calls;
}
ok('d Inteligencia guardada ⇒ vuelve a Inteligencia (una sola vez)', JSON.stringify(run({ saved: 'intelligence' })) === '["intelligence"]');
ok('e nombre desconocido ⇒ nada', run({ saved: 'admin' }).length === 0 && run({ saved: null }).length === 0);
ok('f el usuario ya navegó ⇒ nada', run({ saved: 'market', cur: 'workspace' }).length === 0);
ok('g con un modal abierto ⇒ nada', run({ saved: 'market', modal: true }).length === 0);
ok('h con el onboarding abierto ⇒ nada', run({ saved: 'market', onb: true }).length === 0);
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

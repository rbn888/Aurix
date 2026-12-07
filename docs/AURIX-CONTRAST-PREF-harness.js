'use strict';
// AURIX-CONTRAST-PREF-harness — v876 · P2-03: «Bordes reforzados» en Preferencias, el mismo refuerzo
// que prefers-contrast: more, elegible a mano, aplicado antes de pintar y sin subir el plano de las cifras.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-CONTRAST-PREF — v876 · P2-03\n');
function C(stored, sysMore) {
  const store = stored == null ? {} : { aurix_pref_contrast: stored };
  const c = { _AURIX_CONTRAST_KEY: 'aurix_pref_contrast',
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
    window: { matchMedia: q => ({ matches: !!sysMore && /prefers-contrast: more/.test(q) }) }, store };
  vm.createContext(c); vm.runInContext(fnSrc('_aurixContrastChoice'), c); return c;
}
ok('1 sin elección: sigue al sistema (estándar)', C(null, false)._aurixContrastChoice() === 'standard');
ok('2 sin elección: sigue al sistema (reforzado si lo pide)', C(null, true)._aurixContrastChoice() === 'more');
ok('3 la elección manual gana al sistema', C('standard', true)._aurixContrastChoice() === 'standard' && C('more', false)._aurixContrastChoice() === 'more');
ok('4 se aplica en el <head> antes de la primera pintura', /localStorage\.getItem\('aurix_pref_contrast'\); if \(_ct === 'more' \|\| _ct === 'standard'\) document\.documentElement\.setAttribute\('data-contrast', _ct\);/.test(html));
ok('5 Preferencias ofrece Contraste Normal / Alto, traducidos (v886: «Bordes» no se entendía)', /data-contrast-choice="standard"[^>]*data-i18n="settingsContrastStd"/.test(html) && /data-contrast-choice="more"[^>]*data-i18n="settingsContrastMore"/.test(html)
  && /settingsContrast:\s*'Contraste'/.test(app) && /settingsContrastMore:\s*'Alto'/.test(app) && /settingsContrastMore:\s*'High'/.test(app) && !/Reforzados|'Enhanced'|'Borders'/.test(app));
ok('6 «Reforzados» refuerza tokens Y las tarjetas con borde literal', /:root\[data-contrast="more"\] \{[^}]*--border-subtle:\s*rgba\(255,255,255,0\.22\)/.test(css)
  && /:root\[data-contrast="more"\] :is\([^)]*\.cat-card[^)]*\.intcc-card[^)]*\.wsh-card[^)]*\) \{\s*border-color: rgba\(190, 212, 255, 0\.40\) !important;/.test(css));
ok('7 «Estándar» apaga el refuerzo aunque el sistema lo pida', /@media \(prefers-contrast: more\) \{\s*:root:not\(\[data-contrast="standard"\]\) \{/.test(css));
ok('8 sólo bordes: ningún fondo de superficie cambia (el plano de las cifras no sube)', !/data-contrast="more"\][^{]*\{[^}]*background/.test(css));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

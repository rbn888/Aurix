'use strict';
// AURIX-AUTH-BACK-TO-LANDING-harness — v877
// CONTRATO: la app sin sesión envía al acceso SUSTITUYENDO la página (location.replace), no apilándola.
// Así «atrás» en la pantalla del correo vuelve a la landing y nunca a un portfolio vacío sin sesión.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
function run(withReplace) {
  const nav = { replaced: [], pushed: [] };
  const loc = { origin: 'https://app.aurixsystem.io', pathname: '/', search: '' };
  Object.defineProperty(loc, 'href', { set(v) { nav.pushed.push(v); }, get() { return loc.origin + '/'; } });
  if (withReplace) loc.replace = v => nav.replaced.push(v); else loc.replace = () => { throw new Error('no'); };
  const store = {}; const ss = { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = String(v); } };
  const cx = { window: { location: loc }, sessionStorage: ss, console: { warn() {} }, JSON, Date, Array,
    _SAFE_REDIRECT_TARGETS: new Set(['login.html', 'index.html']), _AURIX_REDIRECT_WINDOW_MS: 30000,
    _AURIX_REDIRECT_MAX: 6, _AURIX_REDIRECT_URL_MAX: 4, _AURIX_REDIRECT_URL_PARAM: '_arl', _aurixReadUrlBounce: () => 0 };
  vm.createContext(cx); vm.runInContext(fnSrc('safeRedirect') + '; this.r = safeRedirect("login.html", "boot");', cx);
  return { r: cx.r, nav };
}
console.log('AURIX-AUTH-BACK-TO-LANDING\n');
const a = run(true);
ok('1 · sin sesión → acceso por replace (no queda la app vacía en el historial)', a.r === true && a.nav.replaced.length === 1 && a.nav.pushed.length === 0, JSON.stringify(a.nav));
ok('2 · mismo destino y contador de rebotes', /\/login\.html\?_arl=1$/.test(a.nav.replaced[0] || ''));
const b = run(false);
ok('3 · si replace no existe, cae a href (no se queda sin redirigir)', b.r === true && b.nav.pushed.length === 1 && /login\.html\?_arl=1/.test(b.nav.pushed[0]));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);

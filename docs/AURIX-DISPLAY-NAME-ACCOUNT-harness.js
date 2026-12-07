'use strict';
// AURIX-DISPLAY-NAME-ACCOUNT-harness — v888
// CONTRATO: el nombre que el usuario escribe en Ajustes se guarda también en SU cuenta
// (user_metadata.display_name), no sólo en el navegador; vaciarlo lo quita; el nombre local anterior a
// v888 se sube una vez si la cuenta no tiene nombre. Nunca bloquea y nunca escribe otra cosa.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-DISPLAY-NAME-ACCOUNT — v888\n');
const calls = []; const store = {};
const cx = { String, Object, Promise, calls, store,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  __sessUser: 'u1',
  supabaseClient: { auth: { updateUser: arg => { calls.push(arg); return Promise.resolve({ data: { user: null } }); },
                            getSession: () => Promise.resolve({ data: { session: cx.__sessUser ? { user: { id: cx.__sessUser } } : null } }) } },
  currentUser: { id: 'u1', email: 'a@b.com', user_metadata: {} } };
vm.createContext(cx);
vm.runInContext([fnSrc('_aurixSyncDisplayNameToAccount'), fnSrc('_aurixAdoptLocalDisplayName'), fnSrc('_aurixMenuDisplayName'), 'var lang = "es";'].join('\n'), cx);
const tick = () => new Promise(r => setTimeout(r, 0));
(async () => {
cx._aurixSyncDisplayNameToAccount('  Rubén  '); await tick();
ok('1 · guardar un nombre lo escribe en la cuenta (display_name, recortado)', calls.length === 1 && calls[0].data.display_name === 'Rubén' && Object.keys(calls[0]).join() === 'data' && Object.keys(calls[0].data).join() === 'display_name', calls);
ok('2 · y se ve al instante en esta sesión', cx._aurixMenuDisplayName() === 'Rubén');
cx._aurixSyncDisplayNameToAccount('Rubén'); await tick();
ok('3 · el mismo nombre no vuelve a escribir', calls.length === 1);
cx._aurixSyncDisplayNameToAccount(''); await tick();
ok('4 · vaciarlo lo quita de la cuenta y vuelve al correo', calls.length === 2 && calls[1].data.display_name === null && cx._aurixMenuDisplayName() === 'a');
cx.currentUser = { id: 'u2', email: 'c@d.com', user_metadata: {} }; cx.__sessUser = 'u2'; store.aurix_display_name = 'Ana'; calls.length = 0;
cx._aurixAdoptLocalDisplayName(); await tick();
ok('5 · un nombre local anterior se sube una vez si la cuenta no tiene', calls.length === 1 && calls[0].data.display_name === 'Ana');
cx.currentUser = { id: 'u3', email: 'e@f.com', user_metadata: { display_name: 'Eva' } }; cx.__sessUser = 'u3'; calls.length = 0;
cx._aurixAdoptLocalDisplayName(); await tick();
ok('6 · si la cuenta ya tiene nombre, el local no lo pisa', calls.length === 0);
cx.currentUser = null; calls.length = 0; cx._aurixSyncDisplayNameToAccount('X'); await tick();
ok('7 · sin sesión no escribe nada', calls.length === 0);
cx.currentUser = { id: 'uA', email: 'a@a.com', user_metadata: {} }; cx.__sessUser = 'uB'; calls.length = 0;
cx._aurixSyncDisplayNameToAccount('Nombre de A'); await tick();
ok('7b · otra pestaña entró con OTRA cuenta: no escribe el nombre de A en la cuenta de B', calls.length === 0);
ok('7c · el chat de Inteligencia no se reinicia por USER_UPDATED (guardar el nombre)', !/ev === 'USER_UPDATED'\) _aurixChatReset/.test(app) && /if \(ev === 'SIGNED_OUT' \|\| ev === 'SIGNED_IN'\) _aurixChatReset\(ev\);/.test(app));
ok('8 · Ajustes llama al guardado en la cuenta y la sesión lo adopta una vez', /else   localStorage\.removeItem\('aurix_display_name'\);\n  \} catch \(_\) \{\}\n  _aurixSyncDisplayNameToAccount\(v\);/.test(app) && /setTimeout\(_aurixAdoptLocalDisplayName, 4000\)/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();

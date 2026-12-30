'use strict';
// AURIX-A17M-L2-LOGIN — Bloque 17M · Lote 2 · P15: acceso con los textos decididos por Marketing, ES y EN.
// · Acceso recurrente (por defecto): «Entra en Aurix» / «Sign in to Aurix».
// · Alta con intención EXPLÍCITA (un botón de registro de la landing: `cta` presente y distinto de `login`):
//   «Descubre qué mueve tu cartera» + «Reúne tus inversiones y comprueba cuáles pesan más» (EN: «See what moves your
//   portfolio» + «Bring your investments together and see which ones weigh the most»).
// · Un solo campo y «Enviar código» / «Send code».
// · No se revela si la cuenta existe: la intención sólo sale de la URL, nunca de una consulta; el envío del código y
//   sus mensajes son los mismos para todos (la lógica del OTP no cambia).
// · Aviso de formato al salir del campo (antes Tab saltaba a «Condiciones» sin explicar nada) y el correo se conserva
//   al cambiar de idioma.
const fs = require('fs'), vm = require('vm'), path = require('path');
const login = fs.readFileSync(path.join(__dirname, '..', 'login.html'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
console.log('AURIX-A17M-L2-LOGIN\n');
const i = login.indexOf('const LOGIN_I18N = {');
const cx = {}; vm.createContext(cx); vm.runInContext('var D = ' + braceSlice(login, i + 'const LOGIN_I18N = '.length - 1) + ';', cx);
const D = cx.D;
const both = (k, es, en) => D.es[k] === es && D.en[k] === en;
ok('recurrente: «Entra en Aurix» / «Sign in to Aurix»', both('lg.publicAccess', 'Entra en Aurix', 'Sign in to Aurix'), D.es['lg.publicAccess'] + ' / ' + D.en['lg.publicAccess']);
ok('alta: «Descubre qué mueve tu cartera» / «See what moves your portfolio»', both('lg.signupTitle', 'Descubre qué mueve tu cartera', 'See what moves your portfolio'));
ok('alta: subtítulo decidido ES y EN', both('lg.signupHint', 'Reúne tus inversiones y comprueba cuáles pesan más', 'Bring your investments together and see which ones weigh the most'));
ok('botón: «Enviar código» / «Send code»', both('lg.sendCode', 'Enviar código', 'Send code'));
ok('aviso de formato al salir del campo, ES y EN', /nombre@dominio/.test(D.es['lg.err.emailFormat'] || '') && /name@domain/.test(D.en['lg.err.emailFormat'] || ''));
const intent = braceSlice(login, login.indexOf('function _lgSignupIntent('));
ok('la intención de alta sale SÓLO de la URL (cta de un botón de registro, distinto de «login»)', /q\.get\('cta'\)/.test(intent) && /!== 'login'/.test(intent) && !/client|rpc|fetch|from\(/.test(intent));
ok('con intención de alta se cambian título y subtítulo antes de pintar los textos', /if \(_lgSignupIntent\(\)\) \{[^}]*setAttribute\('data-i18n', 'lg\.signupTitle'\)[^}]*setAttribute\('data-i18n', 'lg\.signupHint'\)/.test(login) && login.indexOf('if (_lgSignupIntent())') < login.indexOf('applyLoginI18n();\n    setLoginLang(LOGIN_LANG);'));
ok('un solo campo de correo en el paso de acceso', (login.slice(login.indexOf('id="authSection"'), login.indexOf('id="otpSection"')).match(/<input /g) || []).length === 1);
const blur = braceSlice(login, login.indexOf('function _lgEmailFormatHint('));
ok('al salir con un correo incompleto se explica el formato (y se marca aria-invalid)', /_isValidEmail/.test(blur) && /lg\.err\.emailFormat/.test(blur) && /aria-invalid/.test(blur) && /emailEl\.addEventListener\('blur', _lgEmailFormatHint\)/.test(login));
ok('el aviso no pisa la cuenta atrás de reintentos', /if \(cooldown\) return;/.test(blur));
ok('el aviso desaparece al corregir el correo', /emailEl\.addEventListener\('input', _lgEmailFormatClear\)/.test(login));
ok('cambiar de idioma no toca el campo de correo', !/emailEl\.value\s*=/.test(braceSlice(login, login.indexOf('function setLoginLang('))) && !/getElementById\('email'\)/.test(braceSlice(login, login.indexOf('function setLoginLang('))));
ok('la lógica del OTP no cambia: shouldCreateUser sigue igual en envío y reenvío', (login.match(/options: \{ shouldCreateUser: true, data: /g) || []).length === 2);
// Sin subir versiones: el número del acceso sigue siendo el que publicó main (version.json.loginhtml); lo sube quien publica.
const vj = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'version.json'), 'utf8'));
ok('sin subir versiones del acceso (AURIX_LOGIN_BUILD = version.json.loginhtml de main)', new RegExp('var AURIX_LOGIN_BUILD = ' + vj.loginhtml + ';').test(login), vj.loginhtml);
// Cierre 17M (revisión de Rubén, P15): «Te enviaremos un código por correo» donde falte, y el error asociado al campo.
ok('«Te enviaremos un código por correo» / «We\'ll send you a code by email»', both('lg.codeHint', 'Te enviaremos un código por correo', "We'll send you a code by email"));
ok('el aviso del código acompaña al alta (cuyo subtítulo no lo dice) y no se repite en el acceso recurrente',
  /id="lgCodeHint"[^>]*data-i18n="lg\.codeHint"[^>]*hidden/.test(login) && /if \(_lgSignupIntent\(\)\) \{[^}]*lgCodeHint[^}]*hidden = false/.test(login));
ok('el campo de correo lleva SIEMPRE asociado su mensaje de error (aria-describedby en el marcado)', /<input id="email"[^>]*aria-describedby="auth-error"/.test(login));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);

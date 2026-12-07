'use strict';
// AURIX-LOGIN-LEGAL-harness — v895 · P1-3 (auditoría 07-12): el acceso dice qué se acepta y enlaza Condiciones y Privacidad.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'login.html'), 'utf8');
const ver = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'version.json'), 'utf8'));
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-LOGIN-LEGAL — v895\n');
ok('1 · enlaces a terms.html y privacy.html en el paso del correo', /<p class="auth-legal">[\s\S]*href="terms\.html"[\s\S]*href="privacy\.html"[\s\S]*<\/p>/.test(html));
ok('2 · textos en los dos idiomas', /'lg\.legalPrivacy': 'Política de privacidad'/.test(html) && /'lg\.legalPrivacy': 'Privacy policy'/.test(html));
ok('3 · versión de login subida a la par (guarda de caché)', /var AURIX_LOGIN_BUILD = (\d+);/.exec(html)[1] === String(ver.loginhtml));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

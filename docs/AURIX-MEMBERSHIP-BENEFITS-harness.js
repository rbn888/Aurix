'use strict';
// AURIX-MEMBERSHIP-BENEFITS-harness — v917 · M16: Membresía dice qué añade Premium, en una lista corta y
// VERIFICABLE: cada punto corresponde a una capacidad que el código exige a Premium. Sin precio ni oferta
// (eso no se toca) y sin repetir lo que ya dice la tarjeta Free.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-MEMBERSHIP-BENEFITS\n');
const sec = html.slice(html.indexOf('id="settingsSectionPlan"'), html.indexOf('id="settingsSectionProfile"'));
ok('lista «Premium añade» dentro de la tarjeta Premium, antes del botón', /class="plan-compare"[\s\S]*planCmpPrem4[\s\S]*id="planFounderCta"/.test(sec));
ok('cuatro puntos, en los dos idiomas', [1, 2, 3, 4].every(i => (app.match(new RegExp('planCmpPrem' + i + ': \'', 'g')) || []).length === 2));
ok('cada punto exige Premium en el código', /hasFeature\('intelligence\.full'\)/.test(app) && /featureKey: 'workspace\.compound'/.test(app) && /_aurixEntLoaded\(\) && hasAurixPremiumAccess\(\)\) return 'premium';/.test(app) && /if \(period && period\.tier === 'free'\) return _aurixOpenReportTeaser\(period, r\);/.test(app));
// v924 · el informe lo LEE sólo Premium; un Free confirmado recibe una muestra SIN cifras (harness del informe, 9c).
ok('sin precio ni oferta nueva en la sección', !/€|\$|\/mes|30 días/.test(sec.replace(/<!--[\s\S]*?-->/g, '')));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

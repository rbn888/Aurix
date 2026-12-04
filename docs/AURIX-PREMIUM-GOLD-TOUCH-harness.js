'use strict';
// AURIX-PREMIUM-GOLD-TOUCH-harness — v883 (decisión del founder: «de manera sutil»)
// CONTRATO: quien ya es Premium (plan CONFIRMADO por el servidor) ve el oro de la oferta en tres sitios —filo de
// su patrimonio, su distintivo y el borde de su análisis—; Free y «todavía no se sabe» no ven nada. Ninguna cifra,
// ni verde/rojo, ni botón cambia de color.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
const _gi = css.indexOf('v883 · TOQUES DORADOS PARA QUIEN YA ES PREMIUM');
const _ge = css.indexOf('/* v883 · INFORME', _gi);   // sólo SU bloque: lo que viene detrás es otra pieza
const blk = css.slice(_gi, _ge > _gi ? _ge : undefined);
console.log('AURIX-PREMIUM-GOLD-TOUCH\n');
ok('1 · la clase sólo con el plan confirmado por el servidor', /classList\.toggle\('aurix-is-premium', !!\(typeof _aurixEntLoaded === 'function' && _aurixEntLoaded\(\) && hasAurixPremiumAccess\(\)\)\)/.test(app));
ok('2 · tres toques, todos bajo html.aurix-is-premium', (blk.match(/html\.aurix-is-premium /g) || []).length >= 3 && !/^\s*\.(dashboard-top|menu-identity-badge|aurix-intv21)/m.test(blk));
ok('3 · ningún toque cambia cifras, botones ni el semáforo verde/rojo', !/summary-total|totalValue|\bcta\b|btn|positive|negative|--green|--red/.test(blk));
ok('4 · el filo es decorativo (no captura clics)', /\.dashboard-top\.hero-card::after \{[^}]*pointer-events: none/.test(blk));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);

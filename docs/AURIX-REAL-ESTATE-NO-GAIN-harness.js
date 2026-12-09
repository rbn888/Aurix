'use strict';
// AURIX-REAL-ESTATE-NO-GAIN-harness — v915 · decisión del founder: un inmueble NO publica ganancia/pérdida
// (su revalorización no se puede medir: el valor lo estima el usuario). Su rendimiento medible es la renta:
// la renta mensual, que ya se mostraba. Espacio tampoco publica la «apreciación latente».
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-REAL-ESTATE-NO-GAIN\n');
ok('fila / tarjeta: sin ganancia para inmuebles', /const pnlData = \(asset\.type === 'real_estate'\) \? null : assetPnLBase\(asset\);/.test(app));
ok('tarjeta de categoría: sin «% vs coste»', /if \(key === 'real_estate'\) return null;   \/\/ v915/.test(app));
ok('cabecera de la vista: «Sin rendimiento de mercado»', /key === 'cash' \|\| key === 'liquidity' \|\| key === 'real_estate'\) \{\s*changeEl\.className = 'category-perf-change is-flat';/.test(app));
ok('modal y ficha: tampoco', /const pnl = \(asset\.type === 'real_estate'\) \? null : assetPnLBase\(asset\);/.test(app) && /if \(p\.gainLoss && a\.type !== 'real_estate'\)/.test(app));
ok('Panel: sin una «rentabilidad» propia (su coste se iguala al valor al editar: no hay compra real que usar)', !/_reYield|reYieldLabel/.test(app));
ok('Espacio: la «apreciación latente» ya no se pinta (sigue calculada y guardada: cero borrado)', !/<span class="wsre-layer is-latent">/.test(app) && /appreciationTotal: Math\.round\(r\.appreciationTotal\)/.test(app));
ok('la renta sigue visible en la fila', /dar-rent">\+\$\{formatDisplay\(asset\.rent, assetCurr\)\}/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

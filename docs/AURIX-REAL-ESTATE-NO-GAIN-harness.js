'use strict';
// AURIX-REAL-ESTATE-NO-GAIN-harness — v915 · decisión del founder: un inmueble NO publica ganancia/pérdida
// (su revalorización no se puede medir: el valor lo estima el usuario). Su rendimiento medible es la renta:
// rentabilidad BRUTA por alquiler = renta × 12 ÷ valor estimado, sólo si hay renta.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-REAL-ESTATE-NO-GAIN\n');
ok('fila / tarjeta: sin ganancia para inmuebles', /const pnlData = \(asset\.type === 'real_estate'\) \? null : assetPnLBase\(asset\);/.test(app));
ok('tarjeta de categoría: sin «% vs coste»', /if \(key === 'real_estate'\) return null;   \/\/ v915/.test(app));
ok('cabecera de la vista: «Sin rendimiento de mercado»', /key === 'cash' \|\| key === 'liquidity' \|\| key === 'real_estate'\) \{\s*changeEl\.className = 'category-perf-change is-flat';/.test(app));
ok('modal y ficha: tampoco', /const pnl = \(asset\.type === 'real_estate'\) \? null : assetPnLBase\(asset\);/.test(app) && /if \(p\.gainLoss && a\.type !== 'real_estate'\)/.test(app));
const y = app.match(/const _reYield = \(\(\) => \{[\s\S]*?\}\)\(\);/);
ok('rentabilidad por alquiler: renta × 12 ÷ valor, sólo con renta y valor', !!y && /Number\(asset\.rent\) \* 12 \/ v\) \* 100/.test(y[0]) && /!\(Number\(asset\.rent\) > 0\)\) return null/.test(y[0]) && /v > 0\)/.test(y[0]));
if (y) { const f = new Function('asset', 'assetNativeValue', y[0] + '; return _reYield;');
  ok('978,26 €/mes sobre 271.739 € = 4,32 % bruta', Math.abs(f({ type: 'real_estate', rent: 978.26 }, () => 271739) - 4.32) < 0.01);
  ok('sin renta: nada', f({ type: 'real_estate', rent: 0 }, () => 271739) === null); }
ok('rotulada como bruta, en los dos idiomas', /reYieldSuffix: ' bruta\/año'/.test(app) && /reYieldSuffix: ' gross\/yr'/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

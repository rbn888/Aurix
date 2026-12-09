'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-CURRENCY-CLARITY-harness — v910 · H6/M10 · ninguna cifra en € que sea dólares, y sin mezclas sin explicar
// ═════════════════════════════════════════════════════════════════
// Verificado el 09-12 con la cotización real: oro 3.800,70 US$ / 1,0857 = 3.500,7 € (se veía 3.501 €), plata,
// WTI y gas igual. NO había error de dinero: lo confuso era el rótulo «Cotiza en USD» junto a una cifra en €.
//  · Mercado: «Convertido de USD» y, en la ficha, el precio de origen («= 3.800,70 US$ en origen»).
//  · Operaciones: en la moneda del activo (lo que costó cada unidad) y dicho UNA vez.
//  · Aportación periódica: el importe en tu moneda base (ver AURIX-RECURRING-CONTRIBUTIONS M10.*).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-CURRENCY-CLARITY — divisas legibles\n');
ok('Mercado dice lo que es la cifra: «Convertido de USD»', /mkt_quoted_in:\s+c => `Convertido de \$\{c\}`/.test(app) && /mkt_quoted_in:\s+c => `Converted from \$\{c\}`/.test(app));
ok('la ficha enseña el precio de origen (ES y EN)', /mkt_native_price: v => `= \$\{v\} en origen`/.test(app) && /mkt_native_price: v => `= \$\{v\} at source`/.test(app) && /id="mktPrvNative" hidden/.test(html));
ok('…sólo si cotiza en otra moneda y no es un índice; formateado en SU moneda', /_ccy !== String\(baseCurrency\)\.toUpperCase\(\)\s*&& !\(typeof _aurixMktIsIndex === 'function' && _aurixMktIsIndex\(_it\.type\)\)/.test(app) && /style: 'currency', currency: _ccy/.test(app));
ok('operaciones: la moneda del activo se dice una vez, sin convertir al cambio de hoy', /adTxCcyNote:\s+c => `Precios en \$\{c\}, la moneda en que cotiza el activo\.`/.test(app) && /id="adTxCcyNote" hidden/.test(html) && /_show = txs\.length > 0 && _ac !== String\(baseCurrency/.test(app));
ok('aportación: un calendario nuevo nace en tu moneda base', /ccy = r \? _aurixRecCcy\(a, r\) : String\(baseCurrency \|\| 'EUR'\)\.toUpperCase\(\)/.test(app) && /data-ccy="\$\{escHtml\(ccy\)\}"/.test(app) && /ccy: form\.dataset\.ccy/.test(app));
ok('aportación: la conversión usa el tipo REAL o no propone cantidad', /if \(!\(typeof _aurixFxLiveBetween === 'function' && _aurixFxLiveBetween\(rc, ac\)\)\) return \{ price: px, qty: null \};/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

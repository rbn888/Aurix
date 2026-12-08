'use strict';
// AURIX-ADD-MORE-FOLDED-harness — v887
// CONTRATO: en el alta de activo, precio de compra y custodio van PLEGADOS en un <details> nativo, cerrado por
// defecto y al abrir un alta nueva (revisión 04-12: en el móvil empujaban cantidad y valor bajo el teclado).
// Los campos conservan sus id; el rótulo dice lo que contiene (con o sin precio de compra).
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-ADD-MORE-FOLDED — v887\n');
const d0 = html.indexOf('<details class="add-more-details" id="addMoreDetails">'), d1 = html.indexOf('</details>', d0);
const blk = d0 >= 0 ? html.slice(d0, d1) : '';
ok('1 · existe y está cerrado por defecto (sin atributo open)', d0 > 0 && !/id="addMoreDetails"[^>]*\bopen\b/.test(html));
ok('2 · contiene el precio de compra y el custodio, con sus id intactos', /id="purchasePriceGroup"/.test(blk) && /id="assetPurchasePrice"/.test(blk) && /id="assetLocationType"/.test(blk) && /id="assetLocationProvider"/.test(blk));
ok('3 · la cantidad queda FUERA, arriba', html.indexOf('id="assetQty"') < d0 && !/id="assetQty"/.test(blk));
ok('4 · sigue dentro de #qtyGroup (comparte su mostrar/ocultar)', html.lastIndexOf('id="qtyGroup"', d0) > html.lastIndexOf('</div><!-- /.add-v2-left -->', d0));
ok('5 · al abrir un alta nueva se cierra y el rótulo vuelve a «sólo custodio»', /_wlResetLocationForm\(\); \} catch \(_\) \{\}\n  _aurixAddMoreSummary\(false, true\);/.test(app));
ok('6 · el rótulo cambia con el precio de compra visible / oculto', /_ppg\.style\.display = ''; _aurixAddMoreSummary\(true\);/.test(app) && /_ppg\.style\.display = 'none'; _aurixAddMoreSummary\(false\); \}/.test(app));
ok('7 · textos en los dos idiomas', /addMoreSummary:      'Precio, fecha de compra y custodio \(opcional\)'/.test(app) && /addMoreSummary:      'Purchase price, date and custodian \(optional\)'/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

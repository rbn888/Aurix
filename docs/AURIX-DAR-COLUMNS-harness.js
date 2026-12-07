'use strict';
// AURIX-DAR-COLUMNS-harness — v889
// CONTRATO: en escritorio la fila de un activo dentro de su categoría muestra Valor · Ganancia/Pérdida · Peso ·
// 24 h como COLUMNAS con rótulo (data-lab → ::before), anchos fijos para alinearse entre filas y «Gestionar»
// centrado; en tablet horizontal la columna de 24 h cede. Móvil intacto (todo en min-width: 769px).
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-DAR-COLUMNS — v889\n');
ok('1 · las cuatro métricas llevan su rótulo traducido', /class="dar-value [^"]*" data-lab="\$\{escHtml\(t\('darValueLabel'\)\)\}"/.test(app.replace(/\$\{isCash \? '' : flashClass\}/, 'X'))
  && /class="dar-pnl \$\{[^}]+\}" data-lab="\$\{escHtml\(t\('darPnlLabel'\)\)\}"/.test(app) && /class="dar-cat-pct" data-lab="\$\{escHtml\(t\('darWeightShort'\)\)\}"/.test(app) && /class="dar-change \$\{darChangeCls\}" data-lab="\$\{escHtml\(t\('darChangeLabel'\)\)\}"/.test(app));
ok('2 · rótulos en los dos idiomas', /darValueLabel:  'Valor'/.test(app) && /darValueLabel:  'Value'/.test(app) && /darChangeLabel: '24 h'/.test(app));
const i = css.indexOf('v889 · FILA DE ACTIVO DENTRO DE UNA CATEGORÍA'); const blk = i >= 0 ? css.slice(i, i + 4000) : '';
ok('3 · todo el cambio vive en min-width: 769px (móvil intacto)', /@media \(min-width: 769px\) \{\n  \.detail-asset-row \{ align-items: center;/.test(blk));
ok('4 · rótulo encima de la cifra', /\.detail-asset-row \.dar-right > \[data-lab\]::before \{\n    content: attr\(data-lab\); display: block;/.test(blk));
ok('5 · anchos FIJOS con especificidad suficiente (las columnas no bailan ni se solapan)', /\.dar-right > \[data-lab\] \{[^}]*flex: 0 0 auto; width: 118px;/.test(blk) && /\.dar-right > \.dar-pnl   \{[^}]*width: 178px/.test(blk) && /\.dar-right > \.dar-cat-pct \{[^}]*width: 90px/.test(blk));
ok('6 · tablet horizontal: la columna de 24 h cede', /@media \(min-width: 769px\) and \(max-width: 1100px\) \{\n  \.detail-asset-row \.dar-right > \.dar-change \{ display: none; \}/.test(blk));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

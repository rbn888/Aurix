'use strict';
// AURIX-CHART-NAMING-harness — v876 · P0-02: el gráfico, su tooltip y el total usan el mismo nombre,
// y el título del gráfico dice su periodo (24H = la misma cifra que «Rentabilidad 24 h»).
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-CHART-NAMING — v876 · P0-02\n');
const v = k => [...app.matchAll(new RegExp('\\n\\s+' + k + ':\\s+\'([^\']*)\'', 'g'))].map(m => m[1]);
ok('a es: tooltip «Patrimonio» = total «Patrimonio»', v('chartTipValue')[0] === 'Patrimonio' && v('totalValue')[0] === 'Patrimonio');
ok('b en: tooltip «Portfolio value» = total «Portfolio value»', v('chartTipValue')[1] === 'Portfolio value' && v('totalValue')[1] === 'Portfolio value');
ok('c ya no queda «Valor cartera»', !/'Valor cartera'/.test(app));
ok('d el título de cada periodo lleva su prefijo (P0-02 v875 intacto)', /function _aurixBadgeRangeTag\(/.test(app));
// v919 · re-decidido (founder, opción A): el owner único de la cifra 24H es el MOTOR del gráfico (el que colorea la línea).
ok('e en 24H el título es «Rentabilidad 24 h» con la cifra del motor (owner único)', /function _aurixBadgeRet24\(/.test(app) && /emg\.returnPct/.test(app.slice(app.indexOf('function _aurixBadgeRet24('), app.indexOf('function _aurixBadgeRet24(') + 900)));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

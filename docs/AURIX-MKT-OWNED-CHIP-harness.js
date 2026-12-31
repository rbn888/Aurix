'use strict';
// AURIX-MKT-OWNED-CHIP-harness — v886
// CONTRATO: en Mercado, la fila de un activo que el usuario YA tiene dice «En tu patrimonio» (informe 05-12:
// Materias no marcaba su oro). Oro/plata físicos (XAU/XAG con quilates) se reconocen por el metal frente a
// la fila XAUUSD; el resto, por el juez de identidad existente. Sólo lectura: el juez de fusiones no cambia.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-MKT-OWNED-CHIP — v886\n');
let held = [];
const cx = { String, RegExp, activeAssets: () => held, __owned: null, _aurixMktOwnedAsset: it => cx.__owned };
vm.createContext(cx);
vm.runInContext([fnSrc('normalizeSymbol'), fnSrc('_aurixMktAddableType'), fnSrc('_aurixMktOwnsItem')].join('\n'), cx);
held = [{ ticker: 'XAU', karat: 22, goldUnit: 'g', type: 'metal' }];
ok('1 · tu oro de 22K marca la fila XAUUSD de Materias', cx._aurixMktOwnsItem({ symbol: 'XAUUSD', type: 'commodity' }) === true);
ok('2 · y la de «XAU/USD»', cx._aurixMktOwnsItem({ symbol: 'XAU/USD', type: 'commodity' }) === true);
ok('3 · pero no la plata', cx._aurixMktOwnsItem({ symbol: 'XAGUSD', type: 'commodity' }) === false);
ok('4 · el petróleo no es añadible ni se marca', cx._aurixMktOwnsItem({ symbol: 'CL=F', type: 'commodity' }) === false);
held = [];
ok('5 · sin oro, la fila del oro no se marca', cx._aurixMktOwnsItem({ symbol: 'XAUUSD', type: 'commodity' }) === false);
cx.__owned = { id: 'a1' };
ok('6 · fuera de los metales decide el juez de identidad de siempre', cx._aurixMktOwnsItem({ symbol: 'AAPL', type: 'stock' }) === true);
cx.__owned = null;
ok('7 · …y si no lo reconoce, no hay marca', cx._aurixMktOwnsItem({ symbol: 'AAPL', type: 'stock' }) === false);
const row = fnSrc('renderMarketItem');
// RE-DECIDIDO (Rubén, 31-12): «quitaría lo de en tu patrimonio en amarillo… la gente ya sabe lo que tiene». La fila
// ya NO pinta la marca; el juez (_aurixMktOwnsItem) sigue vivo para la ficha («Ver posición»).
ok('8 · la fila ya no pinta «En tu patrimonio» (decisión de Rubén, 31-12) y el juez sigue para la ficha',
  !/mkt-id-owned/.test(row) && typeof cx._aurixMktOwnsItem === 'function');
ok('9 · texto en los dos idiomas', /mkt_owned_chip:  'En tu patrimonio'/.test(app) && /mkt_owned_chip:  'In your wealth'/.test(app));
ok('10 · el juez de fusiones (_aurixSameAssetIdentity) no se ha tocado para esto', !/_aurixMktOwnsItem/.test(fnSrc('_aurixSameAssetIdentity')));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

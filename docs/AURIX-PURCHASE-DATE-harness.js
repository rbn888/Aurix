'use strict';
// AURIX-PURCHASE-DATE-harness — v899 · fase 3a: fecha de compra opcional. Se guarda SÓLO como
// `tx.execDate`; `tx.ts` sigue siendo el registro (24H, flujos, coste medio y fotos intactos).
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1) + '\n'; }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-PURCHASE-DATE — v899 · fase 3a\n');
const ctx = { Date, String, Number }; vm.createContext(ctx);
vm.runInContext(fnSrc('_aurixRecYmd') + fnSrc('_aurixValidExecDate') + fnSrc('_aurixTxShownTs'), ctx);
const today = ctx._aurixRecYmd(new Date());
ok('a fecha válida pasada se acepta', ctx._aurixValidExecDate('2024-03-15') === '2024-03-15');
ok('b hoy se acepta', ctx._aurixValidExecDate(today) === today);
const fut = new Date(); fut.setDate(fut.getDate() + 2);
ok('c futura se rechaza', ctx._aurixValidExecDate(ctx._aurixRecYmd(fut)) === null);
ok('d inexistente (31/02) o mal formada se rechaza', ctx._aurixValidExecDate('2024-02-31') === null && ctx._aurixValidExecDate('15/03/2024') === null && ctx._aurixValidExecDate('') === null);
ok('e se muestra la fecha declarada; sin ella, la del registro', new Date(ctx._aurixTxShownTs({ ts: 5, execDate: '2024-03-15' })).getDate() === 15 && ctx._aurixTxShownTs({ ts: 5 }) === 5);
const add = app.slice(app.indexOf('const _exec = _aurixReadExecDate();'), app.indexOf('const _exec = _aurixReadExecDate();') + 3000);
ok('f el registro sigue en `ts: _buyTs` (= ahora) y la fecha va aparte', /const _buyTs = Date\.now\(\);/.test(add) && /ts: _buyTs, pv: _AURIX_TX_PRICE_CONTRACT, pvPrice: _effectivePrice, mkt: pendingPrice \}\);\n    if \(_exec\.date\) existing\.transactions\[existing\.transactions\.length - 1\]\.execDate = _exec\.date;/.test(add) && /_na\.transactions\[0\]\.execDate = _exec\.date;/.test(app));
ok('g el ledger y los flujos siguen usando el instante del registro', /_ledgerTrade\(existing, 'buy', qty, _effectivePrice, _buyTs\);/.test(add));
ok('h fecha inválida: no se guarda nada (sale antes de mutar)', add.indexOf('if (!_exec.ok) return;') < add.indexOf('existing.costBasis'));
ok('i ningún motor ordena por execDate (coste medio y flujos por ts)', !/execDate/.test(fnSrc('_aurixAvgCostReplay')) && !/execDate/.test(fnSrc('_aurixBackfillFlowsFromTransactions')) && !/execDate/.test(fnSrc('_ledgerTrade')));
ok('j el campo existe, es de fecha y no deja elegir futuro', /<input type="date" id="assetPurchaseDate"/.test(html) && /_ppd\.max = _aurixRecYmd\(new Date\(\)\)/.test(app));
ok('k textos en los dos idiomas', /purchaseDateLabel:   'Fecha de compra'/.test(app) && /purchaseDateLabel:   'Purchase date'/.test(app));
ok('l v901 · las listas visibles se ordenan por la fecha que enseñan; editar/borrar siguen usando la posición ORIGINAL', /txs\.map\(\(tx, i\) => \(\{ tx, i \}\)\)\.sort\(\(x, y\) => \(_aurixTxShownTs\(x\.tx\) - _aurixTxShownTs\(y\.tx\)\) \|\| \(x\.i - y\.i\)\)\.map\(\(\{ tx, i \}\)/.test(app) && /data-index="\$\{i\}"/.test(app));
ok('m los avisos de comportamiento siguen ordenando por registro (no cambian)', /return all\.sort\(\(a, b\) => b\.ts - a\.ts\);/.test(fnSrc('getAllTransactions')));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

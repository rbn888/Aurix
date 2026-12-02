'use strict';
// AURIX-SEARCH-WATCHLIST-CLEAN-harness — v875 · P0-04 (MER-W-01, MER-01, D-11).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
function fn(name) { const s = 'function ' + name + '('; const i = src.indexOf(s); if (i < 0) throw new Error('missing ' + name);
  let k = src.indexOf('{', i), d = 0; for (; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return src.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-SEARCH-WATCHLIST-CLEAN — v875 · P0-04\n');
const wr = fn('_aurixWlResolve');
ok('a Seguimiento: la resolución descarta otra red, contrato, sufijo y token derivado', /!!x\.chain \|\| !!x\.contract \|\| !!x\.networkId/.test(wr) && /tokeni\[sz\]ed/.test(wr));
ok('b Seguimiento: con listing real primero', /Number\(x\.marketCapRank\) > 0\) \|\| _cands\[0\]/.test(wr));
ok('c Seguimiento: una cripto que no cotiza no se pinta', /row\.type === 'crypto' && !\(Number\(row\.current_price \?\? row\.price\) > 0\)\) return;/.test(wr));
const view = fn('renderCurrentMarketView');
ok('d Mercado: la cripto sin precio se oculta sólo si algo de la lista cotiza', /const hidden = results\.some\(_px\) \? results\.filter\(_hide\) : \[\];/.test(view));
ok('e Mercado: enlace para verla, atenuada y bajo «Sin precio verificado»', /data-mkt-show-unpriced/.test(view) && /is-unverified/.test(view) && /mkt-unverified-sep/.test(view));
ok('f Mercado: el enlace funciona (delegación)', /closest\('\[data-mkt-show-unpriced\]'\)\) \{ _mktDiscShowUnpriced = _mktDiscQuery; renderCurrentMarketView\(\); return; \}/.test(src));
ok('g Buscar: oculta la cripto que se queda sin precio (si la cotización respondió) y ofrece verla', /if \(!idx\.some\(has\)\) return;/.test(src) && /data-gs-show-unpriced/.test(src) && /querySelectorAll\('\.gs-row\.is-unverified'\)\.forEach\(li => \{ li\.hidden = false; \}\)/.test(src));
ok('h el alta de un activo NO filtra nada (se puede añadir a mano)', !/is-unverified|mkt_unverified/.test(fn('selectAsset')));
ok('i textos es/en', /mkt_unverified_more: n => n === 1 \? 'Mostrar 1 resultado sin precio verificado'/.test(src) && /mkt_unverified_more: n => n === 1 \? 'Show 1 result without a verified price'/.test(src));
ok('j CSS', /\.market-row\.is-unverified \{ opacity: \.6; \}/.test(css) && /\.gs-row\.is-unverified \{ opacity: \.6; \}/.test(css));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

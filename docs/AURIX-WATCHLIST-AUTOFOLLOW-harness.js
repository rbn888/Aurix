'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-WATCHLIST-AUTOFOLLOW-harness — v908 · lo que compras entra en tu lista de seguimiento
// ═════════════════════════════════════════════════════════════════
// Decisión del founder (09-12): casi todo el mundo quiere seguir lo que tiene. Al dar de alta una posición
// NUEVA, su clave (la de la estrella de Mercado) entra en la lista. Si el usuario la quita, no vuelve.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };

console.log('AURIX-WATCHLIST-AUTOFOLLOW — lo que compras, lo sigues\n');
function mk(initial) {
  const list = [...(initial || [])]; let adds = 0;
  const ctx = { String, watchlistStore: { includes: k => list.includes(k), add: k => { if (!list.includes(k)) { list.push(k); adds++; } } } };
  vm.createContext(ctx);
  vm.runInContext(fnSrc('normalizeSymbol') + '\n' + fnSrc('_aurixWlAutoFollow') + '\nthis.F = _aurixWlAutoFollow;', ctx);
  return { F: ctx.F, list, adds: () => adds };
}

console.log('1 — qué entra:');
for (const [a, key] of [[{ type: 'crypto', ticker: 'BTC' }, 'BTC'], [{ type: 'crypto', ticker: 'usdt' }, 'USDT'], [{ type: 'stock', ticker: 'AAPL' }, 'AAPL'],
                        [{ type: 'etf', ticker: 'VWCE.DE' }, 'VWCE'], [{ type: 'metal', ticker: 'XAU', karat: 24 }, 'XAU']]) {
  const m = mk(); m.F(a); ok(a.type + ' ' + a.ticker + ' → ' + key, JSON.stringify(m.list) === JSON.stringify([key]), JSON.stringify(m.list)); }

console.log('\n2 — qué no entra:');
for (const a of [{ type: 'cash', ticker: 'EUR' }, { type: 'real_estate', ticker: 'PISO' }, { type: 'fund', ticker: 'IE00B4L5Y983' },
                 { type: 'etf', ticker: 'IE00B4L5Y983' }, { type: 'metal', ticker: 'XPT' }, { type: 'crypto', ticker: '' }, null]) {
  const m = mk(); m.F(a); ok((a ? a.type + ' ' + (a.ticker || '(sin ticker)') : 'nulo') + ' → nada', m.list.length === 0, JSON.stringify(m.list)); }
{ const m = mk(['BTC']); m.F({ type: 'crypto', ticker: 'BTC' }); ok('ya seguido: no duplica ni escribe', m.list.length === 1 && m.adds() === 0); }

console.log('\n3 — sólo en el ALTA (si lo quitas, no vuelve):');
{ const src = app;
  const i = src.indexOf('_aurixWlAutoFollow(assets.find(a => a.id === normalFlashId));');
  const branch = src.slice(src.lastIndexOf('normalFlashId = Date.now()', i), i);
  // definición + alta manual + importación desde Excel/CSV (v927, misma regla: sólo altas NUEVAS).
  ok('se llama una vez por camino de alta (manual e importación)', (src.match(/_aurixWlAutoFollow\(/g) || []).length === 3);
  ok('dentro de la rama de posición NUEVA (tras su push y su asiento)', i > 0 && /assets\.push\(\{/.test(branch) && /_ledgerTrade\(assets\.find\(a => a\.id === normalFlashId\)/.test(branch));
  ok('la rama de posición existente NO lo llama', !/_aurixWlAutoFollow/.test(src.slice(src.indexOf('let normalFlashId = existing?.id;'), src.indexOf('normalFlashId = Date.now()', src.indexOf('let normalFlashId = existing?.id;'))))); }
ok('pasa por el almacén único (sella y sincroniza como una estrella)', /watchlistStore\.add\(key\)/.test(fnSrc('_aurixWlAutoFollow')));

console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

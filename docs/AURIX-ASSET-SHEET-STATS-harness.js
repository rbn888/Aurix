'use strict';
// AURIX-ASSET-SHEET-STATS-harness — v894 (founder 07-12: «la ficha de activo, salto de nivel»)
// CONTRATO: la ficha publica los datos derivados que el VM ya calculaba (máximo/mínimo del periodo, 52 semanas,
// histórico disponible) sólo si existen, en moneda base; y «Tu posición» (cantidad, valor, desde tu compra) de los
// MISMOS owners que el Panel, sólo si el usuario tiene el activo. Nada se escribe; al cerrar se limpia.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-ASSET-SHEET-STATS — v894\n');
const el = { stats: { innerHTML: '', hidden: true }, pos: { innerHTML: '', hidden: true } };
let owned = null;
const cx = { Number, Math, String, lang: 'es', escHtml: x => String(x), t: k => ({ mktVmPeriodHigh: 'Máximo del periodo', mktVmPeriodLow: 'Mínimo del periodo', mktPosTitle: 'Tu posición', mktPosQty: 'Cantidad', mktPosValue: 'Valor', mktPosPnl: 'Desde tu compra', units: 'ud.' })[k] || k,
  document: { getElementById: id => id === 'mktPrvStats' ? el.stats : id === 'mktPrvPos' ? el.pos : null },
  _aurixMktToBase: (v, c) => c === 'USD' ? v * 0.9 : v, formatBase: v => v.toFixed(2) + ' €', formatQty: v => String(v),
  // A17M · P08 — los máximos/mínimos de mercado usan el formateador PÚBLICO de Mercado (fuera de «Ocultar cantidades»).
  fmtMktPrice: v => v.toFixed(2) + ' €', baseCurrency: 'EUR',
  _aurixMktItem: { symbol: 'BTC' }, _aurixMktOwnedAsset: () => owned, isClosedAsset: a => a.lifecycleStatus === 'closed',
  assetValueUSD: a => a.qty * a.price, toBase: (v) => v * 0.9, assetPnLBase: a => ({ abs: 100, pct: 2.8 }) };
vm.createContext(cx); vm.runInContext(fnSrc('_aurixMktRenderStats'), cx);
const VM = { valuesCurrency: 'USD', labels: { periodHigh: 'mktVmPeriodHigh', periodLow: 'mktVmPeriodLow' },
  derivedFields: [{ key: 'periodHigh', field: { value: 70000, state: 'derived' } }, { key: 'periodLow', field: { value: 40000, state: 'derived' } }] };
cx._aurixMktRenderStats(VM);
ok('1 · publica máximo y mínimo del periodo convertidos a la base', /Máximo del periodo<\/dt><dd>63000\.00 €/.test(el.stats.innerHTML) && /Mínimo del periodo<\/dt><dd>36000\.00 €/.test(el.stats.innerHTML) && el.stats.hidden === false);
ok('1b · A17M P08: el máximo/mínimo de mercado es cotización pública (fmtMktPrice), no un importe (formatBase)', /const txt = fmtMktPrice\(v, baseCurrency\);/.test(fnSrc('_aurixMktRenderStats')) && !/<dd>\$\{escHtml\(formatBase\(v\)\)\}/.test(fnSrc('_aurixMktRenderStats')));
ok('2 · sin el activo en cartera no hay «Tu posición»', el.pos.hidden === true && el.pos.innerHTML === '');
owned = { ticker: 'BTC', type: 'crypto', qty: 0.15, price: 48000, costBasis: 7000 };
cx._aurixMktRenderStats(VM);
ok('3 · con el activo: cantidad, valor y desde tu compra (owners del Panel)', /Tu posición/.test(el.pos.innerHTML) && /0\.15 BTC/.test(el.pos.innerHTML) && /6480\.00 €/.test(el.pos.innerHTML) && /\+100\.00 € \(\+2,8 %\)/.test(el.pos.innerHTML) && /is-up/.test(el.pos.innerHTML));
cx._aurixMktRenderStats({ valuesCurrency: 'USD', labels: {}, derivedFields: [] });
ok('4 · sin datos derivados: la rejilla se oculta (ningún hueco)', el.stats.hidden === true);
owned = { ticker: 'BTC', type: 'crypto', qty: 0, price: 1, lifecycleStatus: 'closed' }; cx._aurixMktRenderStats(VM);
ok('5 · posición cerrada: no se muestra', el.pos.hidden === true);
ok('6 · se pinta tras la cabecera y se limpia al cerrar', /try \{ _aurixMktRenderStats\(vm\); \} catch \(_\) \{\}/.test(app) && /const st = document\.getElementById\('mktPrvStats'\), ps = document\.getElementById\('mktPrvPos'\); if \(st\) \{ st\.innerHTML = ''; st\.hidden = true; \}/.test(app) && /id="mktPrvStats" hidden/.test(html) && /id="mktPrvPos" hidden/.test(html));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

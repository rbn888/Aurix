#!/usr/bin/env node
// A17M · P08 (cierre) — cartera en EUR con un ETF que cotiza en EUR (EUNL) y un activo en USD (SPY), tipo de
// prueba CONOCIDO (fixture: 1 USD = 0,92 EUR). Se dan de alta desde la ficha con un precio de compra escrito en
// la moneda de la cartera, se GUARDAN, se recarga la página y se reabren:
//   · una sola conversión: EUNL se guarda tal cual (200 €), SPY a 300 € ⇒ 300 / 0,92 = 326,087 US$ por título;
//   · tras recargar, lo guardado es idéntico y el precio medio vuelve a 200 € y 300 € (no 184, 276 ni 326);
//   · la cotización pública (ficha) y el coste personal (precio medio) son cifras distintas, cada una en su sitio.
//
//   node scripts/aurix-a17m-p08save-probe.mjs [--engine=webkit] [--lang=en]
import { setup, chromium, webkit } from './_a17m-lib.mjs';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const LANG = arg('lang', 'es');
const ENGINE = arg('engine', 'chromium') === 'webkit' ? webkit : chromium;
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
const EUR_PER_USD = 0.92;
const num = s => { const m = String(s || '').replace(/\s/g, '').match(/-?[\d.,]+/); if (!m) return NaN; let t = m[0]; t = LANG === 'en' ? t.replace(/,/g, '') : t.replace(/\./g, '').replace(',', '.'); return parseFloat(t); };
const env = await setup({ engine: ENGINE });
console.log(`A17M · P08 — guardar y reabrir en EUR (${ENGINE.name()}, ${LANG})\n`);
const o = await env.open({ lang: LANG });
await o.ev(`localStorage.setItem('portfolio_base_currency', 'EUR')`);
await o.p.reload({ waitUntil: 'domcontentloaded' });
const ready = async () => { for (let k = 0; k < 80; k++) { await o.p.waitForTimeout(200); if (await o.ev(`typeof baseCurrency!=='undefined' && baseCurrency==='EUR' && typeof switchTab==='function' && Array.isArray(assets) && assets.length > 0`).catch(() => false)) return true; } return false; };
ok('cartera en EUR', await ready());
const fx = await o.ev(`toBase(1, 'USD')`);
ok('tipo de prueba conocido: 1 USD = 0,92 EUR', Math.abs(fx - EUR_PER_USD) < 1e-4, String(fx));
async function add(sym, pp) {
  await o.ev(`switchTab('market')`); await o.p.waitForTimeout(900);
  await o.ev(`_aurixMktOpenSymbol(${JSON.stringify(sym)})`); await o.p.waitForTimeout(1500);
  const pub = await o.ev(`(document.getElementById('mktPrvPrice')||{}).textContent || ''`);
  await o.ev(`document.getElementById('mktPrvAddBtn').click()`); await o.p.waitForTimeout(1200);
  await o.p.fill('#assetQty', '2');
  await o.ev(`(function(){ var d = document.getElementById('addMoreDetails'); if (d) d.open = true; })()`);
  await o.p.fill('#assetPurchasePrice', LANG === 'en' ? String(pp) : String(pp).replace('.', ','));
  await o.ev(`document.getElementById('assetForm').requestSubmit()`); await o.p.waitForTimeout(1500);
  return pub.trim();
}
const READ = `(function(){ return assets.filter(function(x){ return /^(EUNL|SPY)/.test(x.ticker||''); }).map(function(x){ return { id: x.id, t: x.ticker, ccy: x.assetCurrency, cost: Math.round(x.costBasis*1000)/1000, tx: (x.transactions||[]).map(function(t){ return { q: t.qty, p: Math.round(t.price*1000)/1000 }; }) }; }); })()`;
const pubEunl = await add('EUNL', 200);
const pubSpy = await add('SPY', 300);
const saved = await o.ev(READ);
const E = saved.find(a => a.t.startsWith('EUNL')), S = saved.find(a => a.t.startsWith('SPY'));
ok('EUNL (cotiza en EUR): se guarda 200 € por título, sin convertir', !!E && E.ccy === 'EUR' && E.tx[0] && E.tx[0].p === 200 && E.cost === 400, JSON.stringify(E));
ok('SPY (cotiza en USD): 300 € ⇒ 326,087 US$ por título, UNA conversión', !!S && S.ccy === 'USD' && S.tx[0] && Math.abs(S.tx[0].p - 300 / EUR_PER_USD) < 0.01, JSON.stringify(S));
// Recargar: lo guardado sobrevive idéntico.
await o.ev(`(function(){ try { if (typeof saveAssets === 'function') saveAssets(); } catch(_){} })()`); await o.p.waitForTimeout(600);
await o.p.reload({ waitUntil: 'domcontentloaded' }); await ready(); await o.p.waitForTimeout(800);
const after = await o.ev(READ);
ok('tras recargar, lo guardado es idéntico (no se reconvierte al leer)', JSON.stringify(after) === JSON.stringify(saved), JSON.stringify(after));
// Reabrir el detalle: precio medio en la moneda de la cartera, de vuelta a la cifra escrita.
async function detail(id) { await o.ev(`(function(){ switchTab('portfolio'); activeAssetId = ${JSON.stringify(id)}; renderAssetDetail(); })()`); await o.p.waitForTimeout(500);
  return o.ev(`({ avg: (document.getElementById('adsAvg')||{}).textContent || '', value: (document.getElementById('adsValue')||{}).textContent || '' })`); }
const dE = await detail(E && E.id), dS = await detail(S && S.id);
ok('EUNL reabierto: precio medio 200 €', Math.abs(num(dE.avg) - 200) < 0.01 && /€/.test(dE.avg), JSON.stringify(dE));
ok('SPY reabierto: precio medio 300 € (ni 276 ni 326: una sola conversión de ida y vuelta)', Math.abs(num(dS.avg) - 300) < 0.01 && /€/.test(dS.avg), JSON.stringify(dS));
// Precio público frente a coste personal.
ok('la cotización pública de la ficha no es el coste personal (EUNL)', !!pubEunl && Math.abs(num(pubEunl) - num(dE.avg)) > 0.5, JSON.stringify({ pub: pubEunl, avg: dE.avg }));
ok('ni en SPY', !!pubSpy && Math.abs(num(pubSpy) - num(dS.avg)) > 0.5, JSON.stringify({ pub: pubSpy, avg: dS.avg }));
ok('sin errores de página', !o.errs.length, o.errs.slice(0, 2).join(' | '));
await o.ctx.close(); await env.close();
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

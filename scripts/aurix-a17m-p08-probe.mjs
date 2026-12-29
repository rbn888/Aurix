#!/usr/bin/env node
// A17M · P08 — la cotización es pública; el importe es personal. Con «Ocultar cantidades»:
//   · la ficha de un ETF enseña precio Y máximos/mínimos de mercado (antes tapaba sólo éstos);
//   · al pasar a «Añadir a cartera» el precio en vivo sigue visible; la posición estimada no;
//   · «Tu posición» (cantidad, valor, ganancia) sigue oculta.
// Y la moneda del coste: con la cartera en EUR y un activo que cotiza en USD, el precio de compra
// dice en qué moneda se escribe y en cuál cotiza. La conversión de la ficha y la del alta coinciden.
//
//   node scripts/aurix-a17m-p08-probe.mjs [--lang=en] [--engine=webkit]
import { setup, chromium, webkit } from './_a17m-lib.mjs';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const LANG = arg('lang', 'es');
const ENGINE = arg('engine', 'chromium') === 'webkit' ? webkit : chromium;
const TX = LANG === 'en' ? { hint: /^In EUR, your portfolio currency\. This asset is quoted in USD\.$/ } : { hint: /^En EUR, la moneda de tu cartera\. Este activo cotiza en USD\.$/ };
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
const env = await setup({ engine: ENGINE });
console.log(`A17M · P08 — cotización pública frente a importe personal (${ENGINE.name()}, ${LANG})\n`);
const MASK = '•••••';
const digits = s => /\d/.test(String(s || '')) && !String(s).includes(MASK);

async function ficha(o, sym) {
  await o.ev(`switchTab('market')`); await o.p.waitForTimeout(900);
  await o.ev(`_aurixMktOpenSymbol(${JSON.stringify(sym)})`);
  for (let k = 0; k < 40; k++) { await o.p.waitForTimeout(150); if (await o.ev(`!!(document.getElementById('mktPrvStats') && !document.getElementById('mktPrvStats').hidden)`)) break; }
}
const STATS = `[].map.call(document.querySelectorAll('#mktPrvStats dd'), function(d){ return d.textContent.trim(); })`;
const POS = `[].map.call(document.querySelectorAll('#mktPrvPos dd'), function(d){ return d.textContent.trim(); })`;
const PRICE = `(function(){ var e = document.querySelector('#marketPreviewOverlay .mkt-prv-price, #mktPrvPrice'); return e ? e.textContent.trim() : null; })()`;

// 1 · Privado: ficha de un ETF que no tienes.
{
  const o = await env.open({ lang: LANG, priv: true });
  await o.p.waitForTimeout(400);
  ok('el modo privado está activo', await o.ev(`_aurixPrivOn()`));
  await ficha(o, 'SPY');
  const st = await o.ev(STATS), px = await o.ev(PRICE);
  ok('la ficha enseña el precio público', digits(px), JSON.stringify(px));
  ok('y los máximos y mínimos de mercado, también públicos', st.length > 0 && st.every(digits), JSON.stringify(st));
  // 2 · Pasar a «Añadir a cartera»: el precio en vivo sigue visible.
  await o.ev(`document.getElementById('mktPrvAddBtn').click()`); await o.p.waitForTimeout(700);
  const live = await o.ev(`(document.getElementById('addV2PreviewPrice')||{}).textContent`);
  ok('en el alta, el precio en vivo sigue visible', digits(live), JSON.stringify(live));
  await o.p.fill('#assetQty', '3').catch(() => {}); await o.p.waitForTimeout(300);
  const val = await o.ev(`(document.getElementById('addV2PreviewValue')||{}).textContent`);
  ok('y la posición estimada (personal) sigue oculta', !digits(val), JSON.stringify(val));
  ok('sin errores de página', !o.errs.length, o.errs.slice(0, 2).join(' | '));
  await o.ctx.close();
}
// 3 · Privado: ficha de algo que SÍ tienes → «Tu posición» oculta.
{
  const o = await env.open({ lang: LANG, priv: true });
  await o.p.waitForTimeout(400); await ficha(o, 'MSFT');
  const pos = await o.ev(POS);
  ok('«Tu posición» sigue oculta (cantidad, valor y ganancia)', pos.length > 0 && pos.every(v => !digits(v) || /^[\d.,]+\s/.test(v) === false), JSON.stringify(pos));
  await o.ctx.close();
}
// 4 · Cartera en EUR, activo en USD: la moneda del coste se explica y la conversión coincide.
{
  const o = await env.open({ lang: LANG });
  await o.ev(`(function(){ try{ localStorage.setItem('portfolio_base_currency','EUR'); }catch(_){} })()`);
  await o.p.reload({ waitUntil: 'domcontentloaded' });
  for (let k = 0; k < 60; k++) { await o.p.waitForTimeout(200); if (await o.ev(`typeof baseCurrency!=='undefined' && baseCurrency==='EUR' && typeof switchTab==='function'`).catch(() => false)) break; }
  await o.p.waitForTimeout(800);
  await ficha(o, 'SPY');
  const px = await o.ev(PRICE);
  await o.ev(`document.getElementById('mktPrvAddBtn').click()`); await o.p.waitForTimeout(700);
  const live = await o.ev(`(document.getElementById('addV2PreviewPrice')||{}).textContent`);
  ok('la conversión a EUR de la ficha y la del alta dan el mismo precio', !!px && px === String(live || '').trim(), JSON.stringify({ px, live }));
  await o.ev(`(function(){ var d = document.getElementById('addMoreDetails'); if (d) d.open = true; })()`); await o.p.waitForTimeout(200);
  const hint = await o.ev(`(function(){ var h = document.getElementById('purchasePriceCcyHint'); return h && !h.hidden ? h.textContent.trim() : null; })()`);
  ok('el precio de compra dice en qué moneda se escribe y en cuál cotiza', !!hint && TX.hint.test(hint), JSON.stringify(hint));
  await o.ctx.close();
}
// 4b · Un ETF que cotiza en EUR con la cartera en USD: el alta convierte desde EUR, no como si fuera USD.
{
  const o = await env.open({ lang: LANG });
  await o.p.waitForTimeout(400); await ficha(o, 'EUNL');
  const px = await o.ev(PRICE), ccy = await o.ev(`(_aurixMktItem && _aurixMktItem.currency) || null`);
  await o.ev(`document.getElementById('mktPrvAddBtn').click()`); await o.p.waitForTimeout(900);
  const live = await o.ev(`(document.getElementById('addV2PreviewPrice')||{}).textContent`);
  const chip = await o.ev(`(document.getElementById('selectedChipPrice')||document.querySelector('.selected-chip-price')||{}).textContent`);
  ok('el fixture sirve EUNL en EUR', ccy === 'EUR', String(ccy));
  ok('ficha y alta coinciden al convertir desde EUR (no se trata como USD)', !!px && px === String(live || '').trim(), JSON.stringify({ px, live, chip }));
  await o.ctx.close();
}
// 5 · Misma moneda: no hay aviso que explicar.
{
  const o = await env.open({ lang: LANG });
  await o.p.waitForTimeout(400); await ficha(o, 'SPY');
  await o.ev(`document.getElementById('mktPrvAddBtn').click()`); await o.p.waitForTimeout(700);
  const hint = await o.ev(`(function(){ var h = document.getElementById('purchasePriceCcyHint'); return h && !h.hidden ? h.textContent.trim() : null; })()`);
  ok('cartera en USD y activo en USD: sin aviso de moneda', hint == null, JSON.stringify(hint));
  await o.ctx.close();
}
await env.close();
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

// AURIX — barrida de desbordes en móvil (v917, founder: «jamás debe quedarse algo así de desordenado»).
// Recorre Panel, una categoría, Mercado (lista y ficha), Intelligence y Espacio a 390 px como un iPhone y
// lista cada texto que se sale de su caja o de su tarjeta. Uso:
//   node scripts/aurix-mobile-overflow-sweep.mjs            (requiere playwright instalado)
// Sale con código 1 si encuentra algún desborde, para usarlo antes de publicar cambios visuales.
import { serve, chromium } from './_ffn-lib.mjs';

const W = Number(process.env.W || 390), H = 844;
const P = [
  { id: 'a_btc', type: 'crypto', ticker: 'BTC', marketSymbol: 'BTC', coinId: 'bitcoin', name: 'Bitcoin', qty: 0.5, price: 60000, costBasis: 20000, assetCurrency: 'USD', transactions: [{ type: 'buy', qty: 0.5, price: 40000, ts: 1 }] },
  { id: 'a_spy', type: 'etf', ticker: 'SPY', marketSymbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', qty: 12, price: 700, costBasis: 6000, assetCurrency: 'USD', transactions: [{ type: 'buy', qty: 12, price: 500, ts: 2 }] },
  { id: 'a_re', type: 'real_estate', ticker: 'PISO', name: 'Piso Madrid centro', qty: 425000, price: 1, costBasis: 425000, assetCurrency: 'EUR', rent: 1450, transactions: [{ type: 'buy', qty: 425000, price: 1, ts: 3 }] },
];

const { s, url } = await serve();
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.route(/vercel\.app\/api\//, async r => { try { const res = await r.fetch({ headers: { ...r.request().headers(), origin: 'https://app.aurixsystem.io' } }); const h = res.headers(); h['access-control-allow-origin'] = '*'; await r.fulfill({ response: res, headers: h }); } catch (_) { await r.abort(); } });
await p.addInitScript(`localStorage.setItem('portfolio_lang','es'); localStorage.setItem('portfolio_base_currency','EUR'); localStorage.setItem('aurix_assets', ${JSON.stringify(JSON.stringify(P))}); localStorage.setItem('portfolio_assets', ${JSON.stringify(JSON.stringify(P))});`);
await p.goto(url, { waitUntil: 'domcontentloaded' });
await p.waitForFunction("typeof switchTab==='function' && typeof _AURIX_ENT_CANON!=='undefined'", null, { timeout: 60000 });
await p.waitForTimeout(5000);
await p.evaluate(`(function(){ try{_aurixCancelLoginRedirect('p');_aurixMarkSessionConfirmed();}catch(_){} var bl=document.getElementById('bootLoader'); if(bl) bl.remove(); var ar=document.getElementById('appRoot'); if(ar) ar.style.opacity='1';
  var f=Object.create(null); _AURIX_ENT_CANON.forEach(function(k){ f[k]=(k!=='workspace.catalog_preview'); });
  _aurixEnt={loaded:true,loading:false,error:null,plan:'premium',status:'active',source:'default',validUntil:null,features:f,sources:Object.create(null),fetchedAt:Date.now()};
  try{ _aurixActiveUserId='qa-sweep'; _aurixStampCacheOwner(); _aurixEntApplyToUi(f); }catch(_){} })()`);

// Un texto «se sale» si su contenido es más ancho que su caja, o si su caja rebasa la de su tarjeta/contenedor visible.
const scan = () => p.evaluate(() => {
  const out = [];
  const vw = document.documentElement.clientWidth;
  for (const e of document.querySelectorAll('body *')) {
    if (!e.offsetParent || e.children.length) continue;
    const txt = (e.textContent || '').trim(); if (!txt) continue;
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.opacity === '0' || cs.textOverflow === 'ellipsis') continue;
    const r = e.getBoundingClientRect(); if (!r.width || r.width <= 2 || r.bottom < 0 || r.top > innerHeight * 3) continue;
    if (/sr-only|visually-hidden/.test(e.className || '') || cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.position === 'absolute' && r.width <= 2) continue;
    // Dentro de una tira con desplazamiento horizontal, salirse es lo esperado.
    let sc = e.parentElement, inScroll = false; while (sc && sc !== document.body) { const o = getComputedStyle(sc).overflowX; if (o === 'auto' || o === 'scroll') { inScroll = true; break; } sc = sc.parentElement; }
    if (inScroll) continue;
    // Recortado por un contenedor (carrusel con overflow oculto): si queda ENTERO fuera de él, no se ve ⇒ no cuenta.
    let clip = e.parentElement, hidden = false;
    while (clip && clip !== document.body) { const ox = getComputedStyle(clip).overflowX; if (ox === 'hidden' || ox === 'clip') { const cr = clip.getBoundingClientRect(); if (r.left >= cr.right - 1 || r.right <= cr.left + 1) { hidden = true; break; } } clip = clip.parentElement; }
    if (hidden) continue;
    // Un recorte con «…» puesto a propósito (nombres largos) no es un desborde.
    let el = e, ell = false; for (let i = 0; i < 3 && el; i++, el = el.parentElement) { if (getComputedStyle(el).textOverflow === 'ellipsis') { ell = true; break; } }
    if (ell) continue;
    // Oculto tras un modal abierto: no cuenta.
    const top = document.elementFromPoint(Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1), Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1));
    if (r.top >= 0 && r.bottom <= innerHeight && top && !e.contains(top) && !top.contains(e) && top.closest('.modal-overlay.open, .manage-overlay.open')) continue;
    let box = e.parentElement; while (box && box !== document.body && getComputedStyle(box).overflow === 'visible' && !/card|sheet|modal|row|tile|stat|pos/i.test(box.className || '')) box = box.parentElement;
    const br = box ? box.getBoundingClientRect() : { left: 0, right: vw };
    const wide = e.scrollWidth > e.clientWidth + 2 && cs.overflow !== 'visible';
    const out_ = r.right > Math.min(br.right, vw) + 2 || r.left < Math.max(br.left, 0) - 2;
    if (wide || out_) out.push(`«${txt.slice(0, 28)}» (${String(e.className || e.tagName).split(' ')[0]})`);
  }
  return out;
});

const views = [
  ['Panel', `switchTab('dashboard')`],
  ['Categoría Cripto', `setActiveCategory('crypto')`],
  ['Inmuebles', `setActiveCategory(null); setTimeout(function(){ setActiveCategory('real_estate'); }, 400)`],
  ['Mercado', `setActiveCategory(null); switchTab('market')`],
  ['Ficha Mercado BTC', `_aurixMktOpenSymbol('BTC')`],
  ['Intelligence', `try{closeMarketPreview()}catch(_){} document.querySelectorAll('.modal-overlay.open').forEach(function(o){o.classList.remove('open')}); switchTab('intelligence')`],
  ['Espacio', `switchTab('workspace')`],
];
let total = 0;
for (const [name, js] of views) {
  await p.evaluate(js).catch(() => {});
  await p.waitForTimeout(3200);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}_${name.replace(/\W+/g, '_')}.png` });
  const found = [...new Set(await scan())].filter(x => !/^«✕»/.test(x));
  total += found.length;
  console.log(`${found.length ? '✗' : '✓'} ${name}${found.length ? ': ' + found.slice(0, 8).join(' · ') : ''}`);
}
await b.close(); s.close();
console.log(total ? `\n✗ ${total} desbordes` : '\n✓ sin desbordes');
process.exit(total ? 1 : 0);

// A100-01 §10 · sonda de auditoría multidispositivo (Pulir). Cartera SINTÉTICA de sonda, sin datos reales.
import { serve, chromium, PORTFOLIO, QUIET_RE } from './_ffn-lib.mjs';
const OUT = process.env.OUT; const onlyW = process.env.W ? [Number(process.env.W)] : [390, 768, 1440];
const { s, url } = await serve(); const b = await chromium.launch();
const ES_RE = /\b(tus?|cartera|patrimonio|añadir|activos?|liquidez|mercado|rentabilidad|cerrar|guardar|cancelar|hoy|semana|importar|buscar|cuenta|precio|cantidad|fecha|ganancia|pérdida|sin datos|desde)\b|[ñ¿¡]/i;
const EN_RE = /\b(the|your|add|close|save|cancel|today|week|search|price|quantity|date|gain|loss|no data|since|holdings|assets?)\b/i;
const ALLOW_EN = /^(Dashboard|Market|Intelligence|Workspace|Premium|Free|AURIX|Aurix|ETF|S&P 500|Bitcoin|Microsoft|BTC|MSFT|SPY|USD|EUR|ISIN|CSV|Excel|OK|Nasdaq|NYSE)$/;
async function run(w, lang, persona) {
  const assets = persona === 'vacia' ? [] : PORTFOLIO; const premium = persona !== 'free-vacia' && persona !== 'vacia' ? true : false;
  const ctx = await b.newContext({ viewport: { width: w, height: w < 800 ? 844 : (w < 1100 ? 1024 : 900) }, hasTouch: w < 800, isMobile: w < 800, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => { if (!QUIET_RE.test(e.message)) errs.push(e.message.slice(0, 140)); });
  p.on('console', m => { if (m.type() === 'error' && !QUIET_RE.test(m.text())) errs.push('console: ' + m.text().slice(0, 140)); });
  await p.route(/vercel\.app\/api\//, async r => { try { const res = await r.fetch({ headers: { ...r.request().headers(), origin: 'https://app.aurixsystem.io' } }); const h = res.headers(); h['access-control-allow-origin'] = '*'; await r.fulfill({ response: res, headers: h }); } catch (_) { await r.abort(); } });
  await p.addInitScript(`try{ localStorage.setItem('portfolio_lang', ${JSON.stringify(lang)}); localStorage.setItem('portfolio_base_currency','EUR'); localStorage.setItem('aurix_assets', ${JSON.stringify(JSON.stringify(assets))}); localStorage.setItem('portfolio_assets', ${JSON.stringify(JSON.stringify(assets))}); localStorage.setItem('aurix_private_v1', '${process.env.PRIV ? 1 : 0}'); }catch(_){}`);
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("typeof switchTab==='function' && typeof _AURIX_ENT_CANON!=='undefined'", null, { timeout: 60000 });
  await p.waitForTimeout(4500);
  await p.evaluate(`(function(){ try{_aurixCancelLoginRedirect('p');_aurixMarkSessionConfirmed();}catch(_){} var bl=document.getElementById('bootLoader'); if(bl) bl.remove(); var ar=document.getElementById('appRoot'); if(ar) ar.style.opacity='1';
    var f=Object.create(null); _AURIX_ENT_CANON.forEach(function(k){ f[k]=${premium ? "(k!=='workspace.catalog_preview')" : 'false'}; });
    _aurixEnt={loaded:true,loading:false,error:null,plan:'${premium ? 'premium' : 'free'}',status:'${premium ? 'active' : 'none'}',source:'default',validUntil:null,features:f,sources:Object.create(null),fetchedAt:Date.now()};
    try{ _aurixActiveUserId='qa-a100'; _aurixStampCacheOwner(); _aurixEntApplyToUi(f); }catch(_){} })()`);
  const close = `try{closeMarketPreview()}catch(_){} document.querySelectorAll('.modal-overlay.open,.manage-overlay.open').forEach(function(o){o.classList.remove('open')}); document.body.style.overflow='';`;
  const views = [['panel', `switchTab('dashboard')`], ['mercado', `${close} switchTab('market')`], ['ficha', `_aurixMktOpenSymbol('BTC')`], ['intelligence', `${close} switchTab('intelligence')`], ['alta', `${close} switchTab('dashboard'); openModal()`], ['liquidez', `${close} openLiquidityModal()`]];
  const rows = [];
  for (const [name, js] of views) {
    await p.evaluate(js).catch(e => errs.push(name + ': ' + e.message.slice(0, 100)));
    await p.waitForTimeout(2600);
    const r = await p.evaluate(({ lang, w, ES, EN, AL }) => {
      const ESr = new RegExp(ES, 'i'), ENr = new RegExp(EN, 'i'), ALr = new RegExp(AL);
      const vw = document.documentElement.clientWidth, res = { hscroll: document.documentElement.scrollWidth > vw + 1, leaks: [], money: [], noname: [], small: [], overflow: [] };
      const vis = e => { if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') return false; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight * 2.5 && r.right > 0 && r.left < vw; };
      const top = e => { const r = e.getBoundingClientRect(); const x = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1), y = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1); if (r.top < 0 || r.bottom > innerHeight) return true; const t = document.elementFromPoint(x, y); return !t || e.contains(t) || t.contains(e); };
      const w_ = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w_.nextNode()) { const n = w_.currentNode, e = n.parentElement, t = n.nodeValue.trim(); if (!t || t.length < 2 || !e || /SCRIPT|STYLE|NOSCRIPT/.test(e.tagName) || !vis(e) || e.closest('[aria-hidden="true"],.sr-only')) continue;
        if (lang === 'en' && ESr.test(t) && !ALr.test(t)) res.leaks.push(t.slice(0, 50));
        if (lang === 'es' && ENr.test(t) && !ALr.test(t)) res.leaks.push(t.slice(0, 50));
        if (document.documentElement.classList.contains('aurix-private') && /([€$£]\s?\d[\d.,]*\d)|(\d[\d.,]*\d\s?[€$£])/.test(t)) res.money.push(t.slice(0, 40)); }
      for (const e of document.querySelectorAll('button,a[href],[role=button],input:not([type=hidden]),select,textarea')) { if (!vis(e) || !top(e)) continue; const r = e.getBoundingClientRect();
        const nm = (e.getAttribute('aria-label') || e.getAttribute('title') || e.innerText || e.value || e.getAttribute('placeholder') || (e.id && document.querySelector('label[for="' + e.id + '"]')?.innerText) || e.closest('label')?.innerText || e.querySelector('img[alt]')?.alt || '').trim();
        const id = (e.id ? '#' + e.id : '') + '.' + String(e.className || e.tagName).split(' ')[0];
        if (!nm) res.noname.push(id);
        if (w < 800 && (r.width < 32 || r.height < 32) && !/^(A)$/.test(e.tagName) && e.type !== 'checkbox') res.small.push(id + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
      for (const e of document.querySelectorAll('body *')) { if (e.children.length || !vis(e) || !top(e)) continue; const t = (e.textContent || '').trim(); if (!t) continue; const cs = getComputedStyle(e); if (cs.textOverflow === 'ellipsis' || e.parentElement && getComputedStyle(e.parentElement).textOverflow === 'ellipsis') continue;
        let sc = e.parentElement, skip = false; while (sc && sc !== document.body) { const o = getComputedStyle(sc).overflowX; if (o === 'auto' || o === 'scroll') { skip = true; break; } sc = sc.parentElement; } if (skip) continue;
        const r = e.getBoundingClientRect(); let cl = e.parentElement, hid = false; while (cl && cl !== document.body) { const ox = getComputedStyle(cl).overflowX; if (ox === 'hidden' || ox === 'clip') { const cr = cl.getBoundingClientRect(); if (r.left >= cr.right - 1 || r.right <= cr.left + 1) { hid = true; break; } } cl = cl.parentElement; } if (hid) continue;
        if (r.right > vw + 2 || e.scrollWidth > e.clientWidth + 2 && cs.overflow !== 'visible') res.overflow.push('«' + t.slice(0, 24) + '» ' + String(e.className || e.tagName).split(' ')[0]); }
      for (const k of ['leaks', 'money', 'noname', 'small', 'overflow']) res[k] = [...new Set(res[k])].slice(0, 12);
      return res;
    }, { lang, w, ES: ES_RE.source, EN: EN_RE.source, AL: ALLOW_EN.source });
    if (OUT) await p.screenshot({ path: `${OUT}/${persona}_${lang}_${w}_${name}.png` });
    rows.push({ view: name, ...r });
  }
  await ctx.close(); return { w, lang, persona, errs: [...new Set(errs)].slice(0, 8), rows };
}
const all = [];
for (const w of onlyW) for (const [lang, persona] of [['es', 'premium'], ['en', 'premium'], ['es', 'vacia']]) { const r = await run(w, lang, persona); all.push(r); console.error('·', w, lang, persona); }
console.log(JSON.stringify(all, null, 1));
await b.close(); s.close();

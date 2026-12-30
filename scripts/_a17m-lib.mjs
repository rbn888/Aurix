// A17M · andamiaje común de las sondas de Mercado: servidor local, sesión Premium SIMULADA y las tres rutas
// de precios servidas por fixtures deterministas (nada de producción). Cartera sintética.
const ROOT = process.env.ROOT || new URL('..', import.meta.url).pathname.replace(/\/$/, '');
process.env.ROOT = ROOT;
const lib = await import(ROOT + '/scripts/_ffn-lib.mjs');
export const { chromium, webkit } = lib;
// La cartera de siempre MÁS un fondo de valor liquidativo diario (para «Valor diario» / «Sin serie intradía»).
export const PORTFOLIO = lib.PORTFOLIO.concat([
  { id: 'a_vgw', type: 'fund', ticker: 'VG-WLD', marketSymbol: '0P00000WLG.F', isin: 'IE00B03HD191', name: 'Vanguard Global Stock Index', qty: 20, price: 40, costBasis: 700, assetCurrency: 'EUR', transactions: [{ type: 'buy', qty: 20, price: 35, ts: 3 }] },
]);
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0); };
export const NOW = Date.now();
export function series(sym, n, stepMs, end = NOW) {
  const h = hash(sym), base = 20 + (h % 400), out = [];
  for (let i = 0; i < n; i++) out.push({ time: end - (n - 1 - i) * stepMs, close: +(base * (1 + 0.02 * Math.sin(i / 6 + (h % 7)) + ((h % 3) - 1) * 0.0004 * i)).toFixed(4) });
  return out;
}
export const RANGE = { '24h': [48, 5 * 60e3], '7d': [84, 2 * 3600e3], '30d': [30, 86400e3], '1y': [52, 7 * 86400e3], all: [60, 30 * 86400e3] };
const J = (r, body, st) => r.fulfill({ status: st || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(body) });
export const delay = ms => new Promise(r => setTimeout(r, ms));
// Tipos de cambio del fixture, coherentes entre sí (unidades por 1 USD): «USDEUR=X» = 0,92 y «EURUSD=X» = 1/0,92.
const FX_PER_USD = { USD: 1, EUR: 0.92, GBP: 0.79, CHF: 0.88, JPY: 150, CAD: 1.36, AUD: 1.52, HKD: 7.8 };
function fxOf(sym) { const m = /^([A-Z]{3})([A-Z]{3})=X$/.exec(String(sym)); if (!m || !FX_PER_USD[m[1]] || !FX_PER_USD[m[2]]) return 1; return +(FX_PER_USD[m[2]] / FX_PER_USD[m[1]]).toFixed(6); }
// Cotizaciones que el fixture sirve en EUR (ETF de Xetra/Ámsterdam): para probar conversiones reales.
export const EUR_QUOTED = /^(EUNL|IWDA|VWCE|SXR8)(\.(DE|AS))?$|\.(DE|AS|MC|PA|MI)$/;

// hist(sym, range) puede devolver: null (fixture normal) · { status } (error HTTP) · { points, granularity }.
export async function setup({ engine = chromium, assets = PORTFOLIO } = {}) {
  const { s, url } = await lib.serve();
  const b = await engine.launch();
  const p0 = await (await b.newContext()).newPage();
  await p0.goto(url, { waitUntil: 'domcontentloaded' });
  // Sondeo con evaluate (CDP): waitForFunction con texto compila en la página y la CSP sin 'unsafe-eval' lo bloquea.
  for (let k = 0; k < 300 && !(await p0.evaluate("typeof convertToNewModel==='function' && typeof _AURIX_ENT_CANON!=='undefined'").catch(() => false)); k++) await p0.waitForTimeout(200);
  const { model, canon } = await p0.evaluate(P => ({ model: convertToNewModel(P), canon: [..._AURIX_ENT_CANON] }), assets);
  await p0.context().close();
  const UID = '11111111-2222-3333-4444-555555555555';
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const exp = Math.floor(NOW / 1000) + 3600;
  const jwt = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: UID, exp, role: 'authenticated', aud: 'authenticated', email: 'qa@example.test' }) + '.sig';
  const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'qa@example.test', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-12-01T00:00:00Z' };
  const sess = { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user };

  async function open({ w = 390, h, lang = 'es', warm = false, snapStore = null, histMs = 150, snapMs = 120, dbMs = 300, hist = null, priv = false, reduced = false, watchlist = [] } = {}) {
    const ctx = await b.newContext({ viewport: { width: w, height: h || (w < 800 ? 844 : 900) }, hasTouch: w < 800, reducedMotion: reduced ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => { if (!lib.QUIET_RE.test(e.message)) errs.push(e.message); });
    const cnt = { hist: 0, snap: 0, histLog: [] };
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, async r => {
      const u = r.request().url(), m = r.request().method();
      if (m === 'OPTIONS') return J(r, {});
      if (/supabase\.co\//.test(u)) {
        if (/\/auth\/v1\/user/.test(u)) return J(r, user);
        if (/\/auth\/v1\/token/.test(u)) return J(r, sess);
        if (/rpc\/aurix_entitlements/.test(u)) { await delay(dbMs); const f = {}; canon.forEach(k => f[k] = k !== 'workspace.catalog_preview'); return J(r, [{ plan: 'premium', subscription_status: 'active', source: 'subscription', valid_until: null, features: f, feature_sources: {} }]); }
        if (/rest\/v1\/user_portfolios/.test(u)) { await delay(dbMs); return J(r, { user_id: UID, assets: model.assets, holdings: model.holdings, updated_at: new Date().toISOString(), portfolio_history: [], category_history: [], watchlist }); }
        if (/rest\/v1\//.test(u)) return J(r, []);
        return J(r, {});
      }
      const q = new URL(u).searchParams;
      if (/\/api\/prices\/snapshot/.test(u)) {
        cnt.snap++; if (process.env.SNAPLOG) console.error('snap', q.get('symbols')); await delay(snapMs);
        const syms = String(q.get('symbols') || '').split(',').filter(Boolean);
        return J(r, { generatedAt: Date.now(), partial: false, snapshot: syms.map(sym => { const hh = hash(String(sym).replace(/\.[A-Z]{1,3}$/, '')); /* mismo instrumento, mismo precio, con o sin sufijo de bolsa */ return { symbol: sym, assetType: 'stock', price: /=X$/.test(sym) ? fxOf(sym) : 20 + (hh % 400), currency: EUR_QUOTED.test(sym) ? 'EUR' : 'USD', change24h: ((hh % 900) - 450) / 100, timestamp: Date.now(), source: 'fixture', stale: false, confidence: 1, requested: sym, providerId: 1 }; }) });
      }
      const yahoo = /\/api\/prices\/history-yahoo/.test(u), cg = !yahoo && /\/api\/prices\/history/.test(u);
      if (yahoo || cg) {
        const sym = yahoo ? q.get('symbol') : q.get('id');
        const rg = yahoo ? (q.get('range') || '24h') : ((+q.get('days') || 1) <= 1 ? '24h' : '7d');
        cnt.hist++; cnt.histLog.push(sym + '|' + rg);
        await delay(typeof histMs === 'function' ? histMs(sym, rg) : histMs);
        const o = hist ? hist(sym, rg) : null;
        if (o && o.status) return J(r, { ok: false, error: 'fixture' }, o.status);
        const [n, st] = RANGE[rg] || RANGE['24h'];
        const pts = (o && o.points) || series(sym, n, st);
        if (cg) return J(r, { prices: pts.map(x => [x.time, x.close]) });
        return J(r, { ok: true, symbol: sym, source: 'yahoo', currency: 'USD', granularity: (o && o.granularity) || (rg === '24h' ? '5m' : '1d'), previousClose: pts.length ? pts[0].close : null, points: pts.map(x => ({ time: x.time, open: x.close, high: x.close, low: x.close, close: x.close, volume: 1 })) });
      }
      return J(r, {}, 503);
    });
    await p.addInitScript(`try{ if(!sessionStorage.getItem('__a17m')){ sessionStorage.setItem('__a17m','1');
      localStorage.setItem('portfolio_lang', ${JSON.stringify(lang)}); localStorage.setItem('aurix_onboarding_completed','1');
      localStorage.setItem('sb-ozcasyufbknnuemllwso-auth-token', ${JSON.stringify(JSON.stringify(sess))});
      ${priv ? `localStorage.setItem('aurix_private_v1','1');` : ''}
      ${watchlist.length ? `localStorage.setItem('aurix_watchlist', ${JSON.stringify(JSON.stringify(watchlist))});` : ''}
      ${warm ? `localStorage.setItem('aurix_assets', ${JSON.stringify(JSON.stringify(assets))}); localStorage.setItem('aurix_cache_owner', ${JSON.stringify(UID)});` : ''}
      ${snapStore ? `localStorage.setItem('aurix.market.snapshots.v1', ${JSON.stringify(snapStore)});` : ''} } }catch(_){}
      (function(){ var T0=performance.now(); window.__boot={};
        function vis(e){ if(!e) return false; var r=e.getBoundingClientRect(); if(!(r.width>0&&r.height>0)) return false; for(var x=e;x;x=x.parentElement){var c=getComputedStyle(x); if(c.display==='none'||c.visibility==='hidden'||+c.opacity===0) return false;} return true; }
        function tick(){ try{ var bl=document.getElementById('bootLoader'); var splash=!!(bl&&getComputedStyle(bl).display!=='none'&&+getComputedStyle(bl).opacity>0.5);
          var tv=document.getElementById('totalValue');
          if(!window.__boot.panel && !splash && tv && vis(tv) && !tv.classList.contains('skeleton') && /\\d|•/.test(tv.textContent)) window.__boot.panel=Math.round(performance.now()-T0);
        }catch(e){} if(!window.__boot.panel && performance.now()-T0<15000) setTimeout(tick,16); }
        setTimeout(tick,16); })();`);
    // Ojo: con waitUntil 'commit' + waitForFunction el analizador de Playwright frena la carga de app.js.
    await p.goto(url, { waitUntil: 'domcontentloaded' });
    for (let k = 0; k < 100; k++) { await p.waitForTimeout(200); if (await p.evaluate('!!(window.__boot && window.__boot.panel)').catch(() => false)) break; }
    return { ctx, p, cnt, errs, ev: x => p.evaluate(x), panel: await p.evaluate('window.__boot && window.__boot.panel || null') };
  }
  return { b, open, close: async () => { await b.close(); s.close(); } };
}

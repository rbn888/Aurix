// Sonda de carga en frío (v910 · H4): sesión Premium SIMULADA en local, Supabase y plan con retraso; registra qué se VE cada 40 ms.
// Uso: node scripts/aurix-cold-load-probe.mjs 1440 900   ·   DPORT=7000 DENT=7000 (servidor lento)   ·   TAB=intelligence   ·   ENT=free|error
// Carga en frío con sesión Premium SIMULADA (local, sin producción): Supabase y entitlements con retraso.
const { serve, chromium, PORTFOLIO } = await import('/Users/ruben/claude-test/portfolio-freeqa/scripts/_ffn-lib.mjs');
const W = +(process.argv[2] || 1440), H = +(process.argv[3] || 900), CACHE = process.argv[4] === 'cache';
const DPORT = +(process.env.DPORT || 1500), DENT = +(process.env.DENT || 2200);
const { s, url } = await serve(); const b = await chromium.launch();
// 1) modelo y claves canónicas
const p0 = await (await b.newContext()).newPage();
await p0.goto(url, { waitUntil: 'domcontentloaded' });
await p0.waitForFunction("typeof convertToNewModel==='function' && typeof _AURIX_ENT_CANON!=='undefined'", null, { timeout: 60000 });
const { model, canon } = await p0.evaluate(P => ({ model: convertToNewModel(P), canon: [..._AURIX_ENT_CANON] }), PORTFOLIO);
await p0.context().close();
const UID = '11111111-2222-3333-4444-555555555555';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 3600;
const jwt = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: UID, exp, role: 'authenticated', aud: 'authenticated', email: 'qa@example.test' }) + '.sig';
const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'qa@example.test', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-12-01T00:00:00Z' };
const sess = { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user };
const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: W < 800 });
const p = await ctx.newPage();
const delay = ms => new Promise(r => setTimeout(r, ms));
const J = (r, body, st) => r.fulfill({ status: st || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(body) });
await p.route(/supabase\.co\//, async r => {
  const u = r.request().url();
  if (r.request().method() === 'OPTIONS') return J(r, {});
  if (/\/auth\/v1\/user/.test(u)) return J(r, user);
  if (/\/auth\/v1\/token/.test(u)) return J(r, sess);
  if (/rpc\/aurix_entitlements/.test(u)) { await delay(DENT); if (process.env.ENT === 'error') return J(r, { message: 'boom' }, 500); if (process.env.ENT === 'free') return J(r, [{ plan: 'free', subscription_status: 'none', source: 'default', valid_until: null, features: {}, feature_sources: {} }]); const f = {}; canon.forEach(k => f[k] = k !== 'workspace.catalog_preview'); return J(r, [{ plan: 'premium', subscription_status: 'active', source: 'subscription', valid_until: null, features: f, feature_sources: {} }]); }
  if (/rest\/v1\/user_portfolios/.test(u)) { await delay(DPORT); return J(r, { user_id: UID, assets: model.assets, holdings: model.holdings, updated_at: new Date().toISOString(), portfolio_history: [], category_history: [], watchlist: [] }); }
  if (/rest\/v1\//.test(u)) return J(r, []);
  return J(r, {});
});
await p.route(/vercel\.app\/api\//, r => J(r, {}, 503));
await p.addInitScript(`localStorage.setItem('portfolio_lang','es'); localStorage.setItem('sb-ozcasyufbknnuemllwso-auth-token', ${JSON.stringify(JSON.stringify(sess))});` + (process.env.TAB ? `sessionStorage.setItem('aurix_last_tab_v1', '${process.env.TAB}');` : '') + (process.env.ONB ? "localStorage.setItem('aurix_onboarding_completed','1');" : '') + (CACHE ? `localStorage.setItem('aurix_assets', ${JSON.stringify(JSON.stringify(PORTFOLIO))}); localStorage.setItem('aurix_cache_owner', ${JSON.stringify(UID)});` : ''));
// sonda de fotogramas: qué es VISIBLE (no tapado por el splash) cada 50 ms
await p.addInitScript(`(function(){ var T0=performance.now(), log=[], last=''; window.__frames=log;
  function vis(e){ if(!e) return false; var r=e.getBoundingClientRect(); if(!(r.width>0&&r.height>0)) return false; for(var x=e;x;x=x.parentElement){var c=getComputedStyle(x); if(c.display==='none'||c.visibility==='hidden'||+c.opacity===0) return false;} return true; }
  function tick(){ try{ var bl=document.getElementById('bootLoader'); var splash=!!(bl&&getComputedStyle(bl).display!=='none'&&+getComputedStyle(bl).opacity>0.5);
    var tv=document.getElementById('totalValue'), ac=document.getElementById('assetCount'), ob=document.getElementById('onboardingOverlay');
    var tab=(typeof currentTab!=='undefined'?currentTab:'?'); var tiers=[].slice.call(document.querySelectorAll('[data-tier]')).filter(vis).map(function(e){return e.textContent.trim()}).join(',');
    var emp=[].slice.call(document.querySelectorAll('.empty-state,#emptyState,.dash-empty,.wsc-empty-title,.intprev-card,[class*="free-"],[class*="paywall"],[class*="upsell"],.wsfc,[class*="wsh-free"],[data-plan="free"]')).filter(vis).map(function(e){return (e.id||e.className).toString().slice(0,24)}).join(',');
    var st=(splash?'SPLASH':'—')+' | tab='+tab+' | total='+(tv?(vis(tv)&&!tv.classList.contains('skeleton')?tv.textContent.trim():'(oculto/esqueleto)'):'?')+' | n='+(ac?(vis(ac)&&!ac.classList.contains('skeleton')?ac.textContent.trim():'(oculto)'):'?')+' | plan='+(tiers||'-')+' | onb='+(ob&&vis(ob)&&ob.classList.contains('open')?'ABIERTO':'no')+' | vacío='+(emp||'-');
    if(st!==last){ last=st; log.push(Math.round(performance.now()-T0)+'ms  '+st); } }catch(e){} if(performance.now()-T0<9000) setTimeout(tick,40); }
  tick(); })();`);
await p.goto(url, { waitUntil: 'commit' });
if (process.env.SHOTAT) { await p.waitForTimeout(+process.env.SHOTAT); await p.screenshot({ path: process.env.SHOT }); await p.waitForTimeout(Math.max(0, 8500 - +process.env.SHOTAT)); } else await p.waitForTimeout(8500);
console.log((await p.evaluate('window.__frames||[]')).join('\n')); if (process.env.STEPS) console.log(JSON.stringify(await p.evaluate('({steps:(window.__AURIX_BOOT||{}).steps, errors:(window.__AURIX_BOOT||{}).errors, n:(typeof assets!=="undefined"?assets.length:-1)})'), null, 1));
await b.close(); s.close();

#!/usr/bin/env node
// A17M · Lote 0-1 — capturas con datos FICTICIOS (fixtures), mismo guion para la versión actual y la
// propuesta. ROOT elige el árbol; --out la carpeta; --tag el prefijo («actual» / «propuesta»).
//
//   ROOT=<árbol> node scripts/aurix-a17m-shots.mjs --out=<carpeta> --tag=actual
import { setup, chromium, series, RANGE } from './_a17m-lib.mjs';
import { mkdirSync } from 'node:fs';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const OUT = arg('out', '.'), TAG = arg('tag', 'shot'), LANG = arg('lang', 'es');
mkdirSync(OUT, { recursive: true });
const env = await setup({ engine: chromium });
const shot = async (p, name, sel) => { const path = `${OUT}/${TAG}-${name}.png`; if (sel) { const el = await p.$(sel); if (el) { await el.screenshot({ path }); return path; } } await p.screenshot({ path }); return path; };
const y = new Date(); y.setDate(y.getDate() - 1); y.setHours(22, 0, 0, 0);
const [n24, st24] = RANGE['24h'];
const states = (sym, rg) => sym === 'AAPL' ? { status: 503 } : (sym === 'MSFT' && rg === '24h') ? { points: series(sym, n24, st24, y.getTime()) } : /^0P/.test(sym) ? { granularity: '1d', points: series(sym, 4, 86400e3) } : null;

for (const w of [390, 1440]) {
  // 1 · «Todo» mientras llega el histórico (red lenta): relleno gris frente a «Cargando histórico».
  { const o = await env.open({ w, lang: LANG, histMs: 4000 });
    await o.p.waitForTimeout(400); await o.ev(`currentMarketTab='all'; switchTab('market')`); await o.p.waitForTimeout(900);
    await shot(o.p, `mercado-cargando-${w}`, w < 800 ? null : '#marketList'); await o.ctx.close(); }
  // 2 · Seguimiento resuelto con los cuatro casos: curva de hoy, error, sesión anterior y fondo diario.
  { const o = await env.open({ w, lang: LANG, histMs: 120, hist: states, watchlist: ['VG-WLD', 'AAPL'] });
    await o.p.waitForTimeout(400); await o.ev(`switchTab('market')`); await o.p.waitForTimeout(3500);
    await shot(o.p, `mercado-estados-${w}`, w < 800 ? null : '#marketList'); await o.ctx.close(); }
  // 3 · Buscar «oro» con Seguimiento (un oro seguido).
  { const o = await env.open({ w, lang: LANG, watchlist: ['XAU'] });
    await o.p.waitForTimeout(400); await o.ev(`currentMarketTab='watchlist'; switchTab('market')`); await o.p.waitForTimeout(1500);
    await o.p.fill('#marketSearchInput', LANG === 'en' ? 'gold' : 'oro'); await o.p.waitForTimeout(1800);
    await shot(o.p, `mercado-buscar-oro-${w}`, w < 800 ? null : '.market-screen'); await o.ctx.close(); }
  // 4 · Escenarios con «Ocultar cantidades».
  { const o = await env.open({ w, lang: LANG, priv: true });
    await o.p.waitForTimeout(600); await o.ev(`(function(){ try{ localStorage.removeItem(_WSB_PARAMS_KEY); lastRefreshAt = Date.now(); }catch(_){} switchTab('workspace'); _wsOpenSurface('scenario'); })()`); await o.p.waitForTimeout(900);
    await shot(o.p, `escenarios-privado-${w}`, '.wsb-params'); await o.ctx.close(); }
  // 5 · Ficha de un ETF con «Ocultar cantidades».
  { const o = await env.open({ w, lang: LANG, priv: true });
    await o.p.waitForTimeout(400); await o.ev(`switchTab('market')`); await o.p.waitForTimeout(900); await o.ev(`_aurixMktOpenSymbol('SPY')`); await o.p.waitForTimeout(1500);
    await shot(o.p, `ficha-privado-${w}`, '#marketPreviewOverlay .modal, #marketPreviewOverlay > div'); await o.ctx.close(); }
}
await env.close();
console.log('ok', OUT, TAG);

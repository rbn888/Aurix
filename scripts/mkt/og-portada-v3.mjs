// A09-03 · carátulas de la portada V3 (og-aurix-v4-es/en.png, 1200×630) con las fuentes de la web. Uso: node scripts/mkt/og-portada-v3.mjs (requiere playwright-core en /private/tmp/aurix-pw).
import { chromium } from '/private/tmp/aurix-pw/node_modules/playwright-core/index.mjs';
import { readFileSync } from 'node:fs';
const L = new URL('../../landing/', import.meta.url).pathname;
const font = n => readFileSync(L + 'fonts/manrope-' + n + '.ttf').toString('base64');
const T = { es: ['Descubre qué', 'mueve', 'tu patrimonio.', 'en tres inversiones', 'Inteligencia patrimonial'], en: ['Discover what', 'moves', 'your wealth.', 'in three investments', 'Portfolio intelligence'] };
const b = await chromium.launch();
for (const lang of ['es', 'en']) {
  const t = T[lang], pc = lang === 'es' ? ' %' : '%';
  const arc = (dash, rot, col) => `<circle cx="250" cy="250" r="173" fill="none" stroke="${col}" pathLength="100" stroke-dasharray="${dash} 100" transform="rotate(${rot} 250 250)" stroke-width="18" filter="url(#g)" opacity=".68"/><circle cx="250" cy="250" r="173" fill="none" stroke="${col}" pathLength="100" stroke-dasharray="${dash} 100" transform="rotate(${rot} 250 250)" stroke-width="14"/>`;
  let ticks = ''; for (let k = 0; k < 180; k++) ticks += `<path d="M250 45V${k % 5 ? 51 : 57}" stroke="${k < 124 ? '#9ae2ff99' : '#a0b7df40'}" stroke-width="${k % 5 ? 1 : 2}" transform="rotate(${2 * k} 250 250)"/>`;
  const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:M;src:url(data:font/ttf;base64,${font(400)});font-weight:400}@font-face{font-family:M;src:url(data:font/ttf;base64,${font(700)});font-weight:700}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:radial-gradient(ellipse at 76% 50%,#0d2a59,transparent 48%),linear-gradient(120deg,#050812,#081327 82%,#050914);color:#f5f8ff;font-family:M}
.l{position:absolute;left:84px;top:78px}.brand{width:150px}.eb{margin-top:70px;color:#9ccfff;font-size:18px;letter-spacing:3.2px;font-weight:700;text-transform:uppercase;display:flex;align-items:center;gap:14px}.eb:before{content:'';width:32px;height:1px;background:#80c8ff;box-shadow:0 0 8px #2b8aff}
h1{margin:24px 0 0;max-width:560px;font-size:78px;line-height:1.04;letter-spacing:-.061em;font-weight:700}em{font-style:normal;background:linear-gradient(105deg,#d9f3ff 4%,#7dbbff 74%,#839df7);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
.r{position:absolute;right:60px;top:95px;width:440px;height:440px}.c{position:absolute;inset:0;display:grid;align-content:center;justify-items:center}.c span{font-size:14px;letter-spacing:3px;color:#b1d9ff}.c b{font-size:96px;letter-spacing:-.08em;line-height:1.2}.c b i{font-style:normal;font-size:.57em;color:#aedaff}.c small{font-size:18px;color:#ccdef6}
</style><div class="l"><svg class="brand" viewBox="0 0 158 30"><defs><linearGradient id="ice" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#bad9fe"/></linearGradient></defs><path d="M3 27L15 3L27 27" stroke="#abd7ff" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M40 3V17C40 30.8 61 30.8 61 17V3 M76 27V3H88C100 3 100 16.5 88 16.5H76 M87 16.5L97 27 M112 3V27 M128 3L151 27 M151 3L128 27" stroke="url(#ice)" fill="none" stroke-width="3.45" stroke-linecap="round" stroke-linejoin="round"/></svg>
<div class="eb">${t[4]}</div><h1>${t[0]}<br>${t[1]}<br><em>${t[2]}</em></h1></div>
<div class="r"><svg viewBox="0 0 500 500" width="440" height="440"><defs><radialGradient id="gl"><stop stop-color="#132954"/><stop offset=".68" stop-color="#07142e"/><stop offset=".94" stop-color="#0e2343"/><stop offset="1" stop-color="#244677"/></radialGradient><filter id="g" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="10"/></filter></defs><circle cx="250" cy="250" r="152" fill="url(#gl)" stroke="#77cfff55"/><g fill="none" stroke="#89caff33"><circle cx="250" cy="250" r="238"/><circle cx="250" cy="250" r="136"/><circle cx="250" cy="250" r="173" stroke-width="14" stroke="#233955"/></g>${ticks}${arc(28.66, -90, '#86caff')}${arc(21.66, 14.4, '#918cff')}${arc(17.66, 93.6, '#f1cb85')}</svg>
<div class="c"><span>INTELLIGENCE</span><b>69<i>${pc}</i></b><small>${t[3]}</small></div></div>`;
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } }); await p.setContent(html); await p.waitForTimeout(300);
  await p.screenshot({ path: L + `og-aurix-v4-${lang}.png` }); await p.close();
}
await b.close(); console.log('ok');

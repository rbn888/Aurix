import path from 'node:path';
import { pw, setRoot, seedUser, ctxFor, boot } from './a17m-lib.mjs';
setRoot(path.resolve(process.argv[2]));
const b = await pw.chromium.launch(); const { c } = await ctxFor(b, { session: seedUser('i18n@example.test') }); const { p, errs } = await boot(c);
const read = () => p.evaluate(() => ({ acad: [...document.querySelectorAll('.header-tab--academy,.menu-item--academy')].map(e => e.textContent.replace(/\s+/g, ' ').trim()),
  closes: [...new Set(['reduceClose','addClose','liquidityClose','txClose','mktPrvClose','upgradeClose'].map(i => document.getElementById(i).getAttribute('aria-label')))] }));
const es = await read(); await p.evaluate(() => switchLang('en')); await p.waitForTimeout(300); const en = await read();
const row = l => p.evaluate(l => { switchLang(l); const d = document.createElement('div'); d.innerHTML = renderMarketItem({ symbol: 'BTC', name: 'Bitcoin', type: 'crypto', price: 1, change24h: 1, currency: 'USD' }, 0); const b = d.querySelector('.watchlist-btn'); return b && b.getAttribute('aria-label'); }, l);
const star = await row('en'), star2 = await row('es'), star3 = null;
console.log(JSON.stringify({ es, en, starEN: star, starES: star2, trasPulsar: star3, errs }));
await b.close();

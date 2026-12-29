import path from 'node:path';
import { pw, setRoot, seedUser, ctxFor, boot } from './a17m-lib.mjs';
setRoot(path.resolve(process.argv[2]));
const b = await pw.chromium.launch(); const { c } = await ctxFor(b, { session: seedUser('i18n@example.test') }); const { p, errs } = await boot(c);
const read = () => p.evaluate(() => ({ acad: [...document.querySelectorAll('.header-tab--academy,.menu-item--academy')].map(e => e.textContent.replace(/\s+/g, ' ').trim()),
  closes: [...new Set(['reduceClose','addClose','liquidityClose','txClose','upgradeClose','healthClose'].map(i => document.getElementById(i).getAttribute('aria-label')))] }));
const es = await read(); await p.evaluate(() => switchLang('en')); await p.waitForTimeout(300); const en = await read();
console.log(JSON.stringify({ es, en, errs }));
await b.close();

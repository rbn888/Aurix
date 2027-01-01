// A100-01 · SEO-05: aviso IndexNow (Bing, Yandex, Seznam, Naver…) de URL nuevas o cambiadas, con la clave publicada en
// el propio dominio (landing/<clave>.txt). Solo URL del sitemap. Uso, DESPUÉS de publicar y comprobar con cmp:
//   node scripts/herramientas/indexnow.mjs /herramientas/plantillas/control-multibroker/ /cl/conversores/convertir-uf-a-pesos/
import {readFileSync, readdirSync} from 'node:fs';
const landing = new URL('../../landing/', import.meta.url).pathname;
const clave = readdirSync(landing).find(f => /^[0-9a-f]{32}\.txt$/.test(f))?.slice(0, 32);
if (!clave) throw Error('Falta la clave IndexNow en landing/');
const host = 'aurixsystem.io';
const enSitemap = new Set([...readFileSync(landing + 'sitemap.xml', 'utf8').matchAll(/<loc>https:\/\/aurixsystem\.io([^<]+)<\/loc>/g)].map(m => m[1]));
const rutas = process.argv.slice(2);
const fuera = rutas.filter(r => !enSitemap.has(r));
if (!rutas.length || fuera.length) throw Error('Sin URL o fuera del sitemap: ' + fuera.join(' '));
const r = await fetch('https://api.indexnow.org/indexnow', {method: 'POST', headers: {'Content-Type': 'application/json; charset=utf-8'},
  body: JSON.stringify({host, key: clave, keyLocation: `https://${host}/${clave}.txt`, urlList: rutas.map(p => `https://${host}${p}`)})});
console.log('IndexNow', r.status, rutas.length + ' URL');
if (r.status >= 300) process.exit(1);

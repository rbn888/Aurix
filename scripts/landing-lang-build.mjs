#!/usr/bin/env node
// AUR-001 · Portada servida en HTML completo por idioma.
//
// Antes: una sola portada en INGLÉS en el HTML; el español lo ponía app.js al cargar. Un robot sin
// JavaScript (Bing, la mayoría de las IA) sólo veía la versión inglesa.
// Ahora: `landing/index.html` sale en ESPAÑOL y `landing/en/index.html` en INGLÉS, los dos con el texto
// ya escrito, canonical propio y hreflang recíproco. El diccionario de app.js sigue siendo la ÚNICA
// fuente de los textos: este script sólo los escribe en el HTML. Es idempotente: se puede volver a
// ejecutar tras cambiar un texto del diccionario y deja el mismo resultado.
//
// Uso: node scripts/landing-lang-build.mjs [--check]
//   --check  no escribe; falla (exit 1) si los HTML no están al día con el diccionario.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const LANDING = path.join(ROOT, 'landing');
const ORIGIN = 'https://aurixsystem.io';
const URLS = { es: ORIGIN + '/', en: ORIGIN + '/en/' };
const CHECK = process.argv.includes('--check');

// ── Diccionario: el mismo objeto I18N que usa app.js, evaluado en una caja sin DOM ──
function loadDict() {
  const src = fs.readFileSync(path.join(LANDING, 'app.js'), 'utf8');
  const a = src.indexOf('var I18N = {');
  const b = src.indexOf('var LS_KEY');
  if (a < 0 || b < 0 || b < a) throw new Error('No encuentro el diccionario I18N en landing/app.js');
  const ctx = {};
  vm.runInNewContext(src.slice(a, b) + '\n;this.I18N = I18N;', ctx);
  if (!ctx.I18N || !ctx.I18N.es || !ctx.I18N.en) throw new Error('I18N sin es/en');
  return ctx.I18N;
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = s => esc(s).replace(/"/g, '&quot;');
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

// Sustituye el TEXTO de cada elemento con data-i18n (como hace applyLang con textContent).
function fillText(html, dict) {
  const re = /data-i18n="([^"]+)"/g;
  const hits = [];
  let m;
  while ((m = re.exec(html))) hits.push({ key: m[1], at: m.index });
  for (let i = hits.length - 1; i >= 0; i--) {
    const { key, at } = hits[i];
    if (dict[key] == null) continue;
    const open = html.lastIndexOf('<', at);
    const nameM = /^<([a-zA-Z0-9-]+)/.exec(html.slice(open));
    if (!nameM) continue;
    const name = nameM[1].toLowerCase();
    if (VOID.has(name)) continue;
    const openEnd = html.indexOf('>', at);
    if (html[openEnd - 1] === '/') continue;
    let depth = 1, pos = openEnd + 1;
    const tagRe = new RegExp('<(/?)' + name + '(?=[\\s>/])', 'gi');
    tagRe.lastIndex = pos;
    let t, close = -1;
    while ((t = tagRe.exec(html))) {
      depth += t[1] ? -1 : 1;
      if (depth === 0) { close = t.index; break; }
    }
    if (close < 0) throw new Error('Elemento sin cierre para data-i18n="' + key + '"');
    html = html.slice(0, openEnd + 1) + esc(dict[key]) + html.slice(close);
  }
  return html;
}

function setAttr(tag, name, value) {
  const re = new RegExp('\\s' + name + '="[^"]*"');
  const piece = ' ' + name + '="' + escAttr(value) + '"';
  return re.test(tag) ? tag.replace(re, piece) : tag.replace(/\s*\/?>$/, m => piece + m);
}

// Atributos traducibles: alt, aria-label, srcset/src de plantillas {lang}, href de plantillas y capturas.
function fillAttrs(html, dict, lang) {
  return html.replace(/<[a-zA-Z][^>]*\sdata-i18n-(?:alt|aria|srcset|href|src)="[^"]*"[^>]*>/g, tag => {
    const get = n => { const r = new RegExp('\\sdata-i18n-' + n + '="([^"]*)"').exec(tag); return r ? r[1] : null; };
    let out = tag;
    const alt = get('alt'); if (alt && dict[alt] != null) out = setAttr(out, 'alt', dict[alt]);
    const aria = get('aria'); if (aria && dict[aria] != null) out = setAttr(out, 'aria-label', dict[aria]);
    const src = get('src'); if (src) out = setAttr(out, 'src', 'assets/' + src + '-' + lang + '.jpg');
    const ss = get('srcset');
    if (ss) {
      const v = ss.replace(/\{lang\}/g, lang);
      out = setAttr(out, 'srcset', v);
      if (/^<img\b/i.test(out)) out = setAttr(out, 'src', v.split(/\s+/)[0]);
    }
    const hr = get('href'); if (hr) out = setAttr(out, 'href', hr.replace(/\{lang\}/g, lang));
    return out;
  });
}

// Rutas relativas → absolutas desde la raíz, para que /en/ cargue los mismos ficheros.
function absolutize(html) {
  return html.replace(/(\s(?:src|href|srcset|data-i18n-srcset)=")([^"]*)"/g, (all, pre, val) => {
    const fix = u => (/^(?:[a-z][a-z0-9+.-]*:|\/|#|\{)/i.test(u) || u === '') ? u : '/' + u;
    if (/srcset/.test(pre)) return pre + val.split(',').map(p => p.replace(/^(\s*)(\S+)/, (x, sp, u) => sp + fix(u))).join(',') + '"';
    return pre + fix(val) + '"';
  });
}

function head(html, dict, lang) {
  const other = lang === 'es' ? 'en' : 'es';
  const title = dict['meta.title'], desc = dict['meta.desc'];
  const ogImg = ORIGIN + '/og-aurix-v4-' + lang + '.png';   // A09-03 · carátula de la portada V3 (titular y anillo)
  html = html.replace(/<html[^>]*>/, '<html lang="' + lang + '" data-page-lang="' + lang + '">');
  html = html.replace(/<title>[^<]*<\/title>/, '<title>' + esc(title) + '</title>');
  const meta = (attr, key, val) => {
    const re = new RegExp('<meta ' + attr + '="' + key.replace(/:/g, '\\:') + '" content="[^"]*">');
    html = html.replace(re, '<meta ' + attr + '="' + key + '" content="' + escAttr(val) + '">');
  };
  meta('name', 'description', desc);
  meta('property', 'og:title', title);
  meta('property', 'og:description', desc);
  meta('property', 'og:url', URLS[lang]);
  meta('property', 'og:locale', lang === 'es' ? 'es_ES' : 'en_US');
  meta('property', 'og:locale:alternate', other === 'es' ? 'es_ES' : 'en_US');
  meta('property', 'og:image', ogImg);
  meta('property', 'og:image:secure_url', ogImg);
  meta('property', 'og:image:alt', title);
  meta('name', 'twitter:title', title);
  meta('name', 'twitter:description', desc);
  meta('name', 'twitter:image', ogImg);
  meta('name', 'twitter:image:alt', title);
  // canonical propio + hreflang recíproco (se rehace entero para ser idempotente)
  html = html.replace(/\n\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, '');
  html = html.replace(/<link rel="canonical" href="[^"]*">/,
    '<link rel="canonical" href="' + URLS[lang] + '">' +
    '\n  <link rel="alternate" hreflang="es" href="' + URLS.es + '">' +
    '\n  <link rel="alternate" hreflang="en" href="' + URLS.en + '">' +
    '\n  <link rel="alternate" hreflang="x-default" href="' + URLS.es + '">');
  // A22 · enlace rastreable a la otra versión: los botones ES/EN cambian de idioma por JavaScript y ningún enlace
  // llevaba a /en/ (Google solo la conocía por el hreflang). Se reescribe entero para ser idempotente.
  html = html.replace(/<a class="foot-lang"[^>]*>[^<]*<\/a>/,
    '<a class="foot-lang" href="' + (other === 'en' ? '/en/' : '/') + '" hreflang="' + other + '" lang="' + other + '">' + (other === 'en' ? 'English' : 'Español') + '</a>');
  // El comentario antiguo de Open Graph describía la portada única en inglés: ya no es cierto.
  html = html.replace(/<!-- Open Graph \/ X · carátula V3[\s\S]*?-->/,
    '<!-- Open Graph / X · carátula V3 (scripts/aurix-og-render.mjs). Cada idioma tiene su HTML\n       (/ en español, /en/ en inglés, generados por scripts/landing-lang-build.mjs) y su carátula. -->');
  return html;
}

function render(tpl, dict, lang) {
  let html = head(tpl, dict, lang);
  html = fillText(html, dict);
  html = fillAttrs(html, dict, lang);
  return absolutize(html);
}

const I18N = loadDict();
const tpl = fs.readFileSync(path.join(LANDING, 'index.html'), 'utf8');
const outs = {
  [path.join(LANDING, 'index.html')]: render(tpl, I18N.es, 'es'),
  [path.join(LANDING, 'en', 'index.html')]: render(tpl, I18N.en, 'en'),
};
let stale = 0;
for (const [file, html] of Object.entries(outs)) {
  const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (cur === html) { console.log('al día   ', path.relative(ROOT, file)); continue; }
  stale++;
  if (CHECK) { console.log('DESFASADO', path.relative(ROOT, file)); continue; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  console.log('escrito  ', path.relative(ROOT, file));
}
if (CHECK && stale) process.exit(1);

// 01-01 · Rastreo técnico de la web pública a partir de los ficheros de landing/ (sin red): sitemap, canonical, robots,
// títulos, H1, enlaces y recursos internos, profundidad desde la portada, huérfanas, hreflang recíproco y puentes.
// Devuelve incidencias; una lista vacía es el estado sano. Lo usa rastreo.test.mjs sobre landing/ y sobre una copia con
// defectos deliberados. Uso directo: node scripts/herramientas/rastreo.mjs [raíz] → informe JSON.
import fs from 'node:fs';
import path from 'node:path';

const DOMINIO = 'https://aurixsystem.io';
const PUENTE = /^\/herramientas\/(ir|r)\//;

export function rastrear(raiz) {
  raiz = path.resolve(raiz);
  const inc = [], mal = (tipo, url, det = '') => inc.push({tipo, url, det});
  const fichero = u => {
    let p = decodeURIComponent(u.split('#')[0].split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(raiz, p);
    return fs.existsSync(f) && fs.statSync(f).isFile() ? f : null;
  };
  // Todas las páginas HTML publicadas (index.html en cada carpeta).
  const paginas = new Map();
  (function recorrer(dir) {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) recorrer(p);
      else if (e.name === 'index.html') {
        const url = '/' + path.relative(raiz, path.dirname(p)).split(path.sep).filter(Boolean).join('/') + (path.dirname(p) === raiz ? '' : '/');
        paginas.set(url, fs.readFileSync(p, 'utf8'));
      }
    }
  })(raiz);
  const meta = new Map();
  for (const [url, html] of paginas) {
    const cab = html.split(/<body[\s>]/i)[0];
    const robots = (cab.match(/<meta\s+name="robots"\s+content="([^"]*)"/i) || [])[1] || '';
    const m = {
      noindex: /noindex/i.test(robots),
      refresco: /http-equiv="refresh"/i.test(cab),
      titulo: ((cab.match(/<title>([^<]*)<\/title>/i) || [])[1] || '').trim(),
      canonical: (cab.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i) || [])[1] || null,
      descripcion: (cab.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [])[1] || null,
      // Los <h1 dentro de <script> (plantillas de texto de Academy) no son DOM: no cuentan (aviso de Academy, 01-01).
      h1: (html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').match(/<h1[\s>]/gi) || []).length,
      lang: (html.match(/<html[^>]*\slang="([^"]+)"/i) || [])[1] || null,
      alternas: [...cab.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"/gi)].map(x => [x[1], x[2]]),
      enlaces: [...html.matchAll(/<a\s[^>]*href="([^"]+)"/gi)].map(x => x[1].replace(/&amp;/g, '&')),
      recursos: [...html.matchAll(/<(?:script|img|source)\s[^>]*?\bsrc="([^"]+)"/gi), ...html.matchAll(/<link\s[^>]*?rel="(?:stylesheet|icon|apple-touch-icon|preload|modulepreload)"[^>]*?href="([^"]+)"/gi), ...html.matchAll(/\bsrcset="([^"]+)"/gi)]
        .flatMap(x => x[1].split(',').map(s => s.trim().split(/\s+/)[0])),
      // Importaciones de los módulos en línea (import '…' / from '…').
      modulos: [...html.matchAll(/(?:import|from)\s+'([^']+\.m?js)'/g)].map(x => x[1]),
    };
    meta.set(url, m);
  }
  const interno0 = u => u.startsWith('/') && !u.startsWith('//') ? u : u.startsWith(DOMINIO + '/') || u === DOMINIO ? u.slice(DOMINIO.length) || '/' : null;
  // Vercel sirve /carpeta y /carpeta/ con el mismo index.html (comprobado en producción el 01-01): se normaliza a la barra.
  const interno = u => { const x = interno0(u); if (!x) return x; const [r, resto = ''] = x.split(/(?=[?#])/); return !r.endsWith('/') && meta.has(r + '/') ? r + '/' + resto : x; };
  // Sitemap.
  const sm = fs.readFileSync(path.join(raiz, 'sitemap.xml'), 'utf8');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x => x[1]);
  const enSitemap = new Set();
  for (const loc of locs) {
    const u = interno(loc);
    if (!u) { mal('sitemap-externo', loc); continue; }
    if (enSitemap.has(u)) mal('sitemap-duplicado', u);
    enSitemap.add(u);
    if (/[?#]/.test(loc)) mal('sitemap-parametros', u);
    if (PUENTE.test(u)) mal('sitemap-puente', u);
    const m = meta.get(u);
    if (!m) { mal('sitemap-404', u); continue; }
    if (m.noindex) mal('sitemap-noindex', u);
    if (!m.canonical || interno(m.canonical) !== u) mal('sitemap-canonical', u, String(m.canonical));
  }
  if (/<lastmod>/.test(sm) && !/<lastmod>\d{4}-\d{2}-\d{2}/.test(sm)) mal('sitemap-lastmod', 'sitemap.xml');
  // Páginas.
  const titulos = new Map();
  for (const [url, m] of meta) {
    if (PUENTE.test(url)) { if (!m.noindex) mal('puente-indexable', url); continue; }
    if (m.noindex) { if (enSitemap.has(url)) continue; continue; }
    if (!enSitemap.has(url)) mal('indexable-fuera-sitemap', url);
    if (!m.titulo) mal('sin-titulo', url);
    else titulos.set(m.titulo, [...(titulos.get(m.titulo) || []), url]);
    if (m.h1 !== 1) mal('h1', url, m.h1 + ' H1');
    if (!m.canonical) mal('sin-canonical', url);
    else if (interno(m.canonical) !== url) mal('canonical-distinto', url, m.canonical);
    if (!m.descripcion) mal('sin-descripcion', url);
    if (!m.lang) mal('sin-lang', url);
    for (const [hl, href] of m.alternas) {
      const u = interno(href), o = u && meta.get(u);
      if (!o) { mal('hreflang-404', url, hl + ' → ' + href); continue; }
      if (hl !== 'x-default' && !o.alternas.some(([l, h]) => l !== 'x-default' && interno(h) === url)) mal('hreflang-no-reciproco', url, hl + ' → ' + u);
    }
  }
  for (const [t, us] of titulos) if (us.length > 1) mal('titulo-duplicado', us.join(' · '), t);
  // Enlaces y recursos internos; grafo para profundidad y huérfanas.
  const entrantes = new Map();
  for (const [url, m] of meta) {
    for (const href of m.enlaces) {
      const u = interno(href);
      if (!u || u.startsWith('/_vercel/')) continue;
      if (!fichero(u) && !meta.has(u.split('#')[0].split('?')[0])) { mal('enlace-roto', url, href); continue; }
      const destino = u.split('#')[0].split('?')[0];
      if (meta.has(destino) && destino !== url) entrantes.set(destino, new Set([...(entrantes.get(destino) || []), url]));
    }
    for (const r of [...m.recursos, ...m.modulos]) {
      const u = interno(r);
      if (!u || u.startsWith('/_vercel/')) continue;
      if (!fichero(u)) mal('recurso-404', url, r);
    }
  }
  // Profundidad desde la portada por enlaces (sin contar los puentes).
  const prof = new Map([['/', 0]]), cola = ['/'];
  while (cola.length) {
    const u = cola.shift();
    for (const href of meta.get(u)?.enlaces || []) {
      const d = (interno(href) || '').split('#')[0].split('?')[0];
      if (meta.has(d) && !prof.has(d) && !PUENTE.test(d)) { prof.set(d, prof.get(u) + 1); cola.push(d); }
    }
  }
  for (const u of enSitemap) {
    if (!prof.has(u)) mal('inalcanzable-desde-portada', u);
    else if (prof.get(u) > 4) mal('profundidad', u, prof.get(u) + ' clics');
    if (u !== '/' && !(entrantes.get(u)?.size)) mal('huerfana', u);
  }
  return {paginas: paginas.size, indexables: [...meta].filter(([u, m]) => !m.noindex && !PUENTE.test(u)).length, sitemap: locs.length,
    profundidadMax: Math.max(...[...enSitemap].map(u => prof.get(u) ?? 0)), incidencias: inc, prof, entrantes};
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const r = rastrear(path.resolve(process.argv[2] || new URL('../../landing/', import.meta.url).pathname));
  const porTipo = {};
  for (const i of r.incidencias) porTipo[i.tipo] = (porTipo[i.tipo] || 0) + 1;
  console.log(JSON.stringify({paginas: r.paginas, indexables: r.indexables, sitemap: r.sitemap, profundidadMax: r.profundidadMax, porTipo, incidencias: r.incidencias}, null, 1));
}

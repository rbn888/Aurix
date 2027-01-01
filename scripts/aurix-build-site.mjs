#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
// AURIX — ensamblado del SITIO publicable (allowlist) + verificación fail-closed
// ════════════════════════════════════════════════════════════════════════════
// M.06 · SUPERFICIE DE RELEASE — P0. `pages.yml` subía `path: '.'` y `.nojekyll`
// desactiva el filtrado de Jekyll, así que el REPO ENTERO se publicaba en el dominio
// del cliente. Verificado en vivo con HTTP 200 sobre, entre otros: `CLAUDE.md`, la SQL
// de políticas RLS (`db/supabase_rls.sql`), el checklist pre-LIVE de M.04 —que incluye
// una dirección real del founder y la nota de que hay una suscripción TEST en la base
// de PRODUCCIÓN—, el código del webhook de billing, los runbooks de `db/m04_prod/`
// con price IDs de Stripe y las definiciones de agentes de `.claude/agents/`.
// No había credenciales expuestas (todo es `process.env`), pero sí el mapa de la
// frontera de autorización y material interno en la puerta del producto.
//
// Este script publica SÓLO lo que el sitio necesita, y —esto es lo que evita el
// siguiente incidente— FALLA CERRADO si alguna referencia local de un HTML no existe
// dentro del ensamblado. Así, olvidar un asset bloquea el deploy en vez de romper
// producción en silencio.
//
// `api/` y `landing/` NO entran a propósito: los sirve Vercel, no Pages.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname, posix, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Una ruta ABSOLUTA se respeta tal cual: `join(root, '/tmp/x')` la concatenaría DENTRO del repo,
// que es exactamente cómo un ensamblado de prueba acabó como directorio sin seguimiento en el árbol.
const _outArg = process.argv[2] || '_site';
const out = isAbsolute(_outArg) ? _outArg : join(root, _outArg);

// Lo que el sitio necesita, y nada más. Un fichero que no esté aquí NO se publica.
const FILES = [
  'index.html', 'login.html', 'reset.html', 'reset-password.html',
  // Páginas PÚBLICAS de soporte y legales. Tienen que poder abrirse sin sesión
  // —Stripe exige URLs públicas de soporte y condiciones—, así que entran en la
  // allowlist explícitamente. Si faltaran aquí, el enlace desde la app resolvería
  // a 404 y este mismo script lo detectaría antes de publicar.
  'support.html', 'privacy.html', 'terms.html', 'legal-notice.html', 'legal.css', 'legal.js',
  'app.js', 'styles.css', 'config.js', 'aurora-bg.js', 'orb.js', 'academy-entry.js', 'founders-offer.js', 'founders-profile.js',
  'version.json', 'manifest.webmanifest', '.nojekyll',
  // A100-01 · sin robots.txt el dominio de la app respondía 404 a los buscadores: el de la app no bloquea (deja ver el noindex).
  'robots.txt',
  'icon.svg', 'icon-maskable.svg', 'apple-touch-icon.png',
  'icon-192.png', 'icon-512.png', 'icon-512-maskable.png',
];
// SECURITY V3 — `vendor/` aloja las librerías que antes venían de jsDelivr (mismas versiones,
// verificadas contra el tarball de npm). Y la documentación (`*.md`) de los directorios
// publicados NO se publica: `ai/*.md` son especificaciones internas que ningún código carga.
// `academy/` = Aurix Academy (plataforma compilada en ~/Aurix-Academy/plataforma/salida/academia; sin texto de lecciones).
const DIRS = ['ai', 'services', 'splash', 'assets', 'academy', 'vendor'];
const SKIP_IN_DIRS = (p) => !/\.md$/i.test(p);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const missing = [];
for (const f of FILES) {
  const src = join(root, f);
  if (!existsSync(src)) { missing.push(f); continue; }
  mkdirSync(dirname(join(out, f)), { recursive: true });
  cpSync(src, join(out, f));
}
for (const d of DIRS) {
  const src = join(root, d);
  if (!existsSync(src)) { missing.push(d + '/'); continue; }
  cpSync(src, join(out, d), { recursive: true, filter: SKIP_IN_DIRS });
}
if (missing.length) {
  console.error('FALLO: faltan en el repo entradas declaradas del sitio: ' + missing.join(', '));
  process.exit(1);
}

// ── v946 · RENDIMIENTO: el sitio publica el código y los estilos MINIFICADOS (founder 24-12: «que todo cargue más
// rápido»). Medido en un móvil simulado (4G, CPU ×4): app.js pasa de 1,93 MB a 0,87 MB comprimido, los estilos de
// 425 KB a 164 KB, y la app está lista ~40 % antes (6,7 s → 4,0 s). SÓLO se quitan comentarios y espacios y se
// simplifica la sintaxis (`--minify-whitespace --minify-syntax`): NINGÚN nombre se renombra, porque el HTML y el
// propio código llaman a funciones globales por su nombre (onload="_aurixIconImgOk(this)", data-*…). El FUENTE no
// cambia: las pruebas leen el repo, y el sitio es sólo la copia publicable. FAIL-CLOSED: si el minificador falta o
// un fichero no pasa `node --check`, no hay sitio.
// esbuild fijado a una versión: el del repo si existe, si no `npx esbuild@0.24.2` (sin tocar package.json, que
// comparte Vercel).
const ESBUILD_V = '0.24.2';
function esbuildCmd() {
  const local = join(root, 'node_modules', '.bin', 'esbuild');
  if (existsSync(local)) return [local, []];
  return ['npx', ['--yes', 'esbuild@' + ESBUILD_V]];
}
const [ebBin, ebPre] = esbuildCmd();
function minify(rel, css) {
  const f = join(out, rel);
  const before = statSync(f).size;
  const args = ebPre.concat([f, '--log-level=error', '--legal-comments=none', '--outfile=' + f + '.min' + (css ? '.css' : '.js'), '--allow-overwrite'],
    css ? ['--minify'] : ['--minify-whitespace', '--minify-syntax']);
  const r = spawnSync(ebBin, args, { encoding: 'utf8' });
  if (r.status !== 0 || !existsSync(f + '.min' + (css ? '.css' : '.js'))) { console.error('FALLO al minificar ' + rel + ': ' + (r.stderr || r.error || '')); process.exit(1); }
  if (!css) {
    const chk = spawnSync(process.execPath, ['--check', f + '.min' + (css ? '.css' : '.js')], { encoding: 'utf8' });
    if (chk.status !== 0) { console.error('FALLO: ' + rel + ' minificado no es JS válido: ' + chk.stderr); process.exit(1); }
  }
  writeFileSync(f, readFileSync(f + '.min' + (css ? '.css' : '.js'))); rmSync(f + '.min' + (css ? '.css' : '.js'));
  return [before, statSync(f).size];
}
const MIN_JS = ['app.js', 'aurora-bg.js', 'orb.js', 'academy-entry.js', 'legal.js']
  .concat(readdirSync(join(out, 'services')).filter(x => x.endsWith('.js')).map(x => 'services/' + x))
  .concat(readdirSync(join(out, 'ai')).filter(x => x.endsWith('.js')).map(x => 'ai/' + x));
const MIN_CSS = ['styles.css', 'legal.css'];
let _mb = 0, _ma = 0;
for (const f of MIN_JS) { const [b, a] = minify(f, false); _mb += b; _ma += a; }
for (const f of MIN_CSS) { const [b, a] = minify(f, true); _mb += b; _ma += a; }
console.log('minificado: ' + (MIN_JS.length + MIN_CSS.length) + ' ficheros, ' + (_mb / 1048576).toFixed(2) + ' MiB → ' + (_ma / 1048576).toFixed(2) + ' MiB');

// ── Verificación fail-closed: toda referencia local de los HTML debe existir ──
const HTML = FILES.filter(f => f.endsWith('.html'));
const unresolved = [];
for (const h of HTML) {
  const body = readFileSync(join(out, h), 'utf8');
  const refs = new Set();
  // Comillas DOBLES y SIMPLES: `reset.html` usa `href='login.html'`, que un patrón sólo-dobles
  // no verificaba. Un 404 en producción con el gate en verde es justo lo que este paso evita.
  for (const m of body.matchAll(/(?:src|href)\s*=\s*"([^"]+)"/g)) refs.add(m[1]);
  for (const m of body.matchAll(/(?:src|href)\s*=\s*'([^']+)'/g)) refs.add(m[1]);
  for (const r of refs) {
    if (/^(https?:|\/\/|#|mailto:|data:|javascript:)/.test(r)) continue;
    const clean = r.split('?')[0].split('#')[0];
    if (!clean || clean === './' || clean === '/') continue;
    const p = join(out, clean.replace(/^\.\//, '').replace(/^\//, ''));
    if (!existsSync(p)) unresolved.push(h + ' → ' + r);
  }
}
// Los iconos del manifest también tienen que estar.
try {
  const man = JSON.parse(readFileSync(join(out, 'manifest.webmanifest'), 'utf8'));
  for (const ic of (man.icons || [])) {
    const p = join(out, String(ic.src).replace(/^\.\//, ''));
    if (!existsSync(p)) unresolved.push('manifest.webmanifest → ' + ic.src);
  }
} catch (e) { unresolved.push('manifest.webmanifest ilegible: ' + e.message); }

// Y nada interno puede haberse colado.
const FORBIDDEN = ['docs', 'db', 'api', 'scripts', 'supabase', 'email', 'landing', '.claude',
  'memory', '.vercel', '.github', 'CLAUDE.md', 'package.json', 'config.example.js',
  'audit.html', 'boot-check.html', 'index-app-probe.html', 'index-no-app.html',
  'timer-proof.html', 'app-load-test.html', 'brand-aurix.html', '.env.local', '.gitignore'];
const leaked = FORBIDDEN.filter(f => existsSync(join(out, f)));
// Ningún Markdown publicado: es documentación, nunca código de la app.
(function walkMd(d) { for (const e of readdirSync(d)) { const p = join(d, e);
  if (statSync(p).isDirectory()) walkMd(p); else if (/\.md$/i.test(e)) leaked.push(posix.relative(out, p) || e); } })(out);

let count = 0, bytes = 0;
(function walk(d) { for (const e of readdirSync(d)) { const p = join(d, e); const st = statSync(p);
  if (st.isDirectory()) walk(p); else { count++; bytes += st.size; } } })(out);

console.log(JSON.stringify({ site: posix.basename(out), files: count, mib: +(bytes / 1048576).toFixed(2),
  unresolvedRefs: unresolved.length, leakedInternal: leaked.length }, null, 2));
if (unresolved.length) { console.error('\nREFERENCIAS SIN RESOLVER (deploy bloqueado):'); unresolved.forEach(u => console.error('  ✗ ' + u)); }
if (leaked.length) { console.error('\nMATERIAL INTERNO EN EL SITIO (deploy bloqueado):'); leaked.forEach(l => console.error('  ✗ ' + l)); }
if (unresolved.length || leaked.length) process.exit(1);
console.log('\nSITIO OK — ' + count + ' ficheros, ninguna referencia sin resolver, cero material interno.');

'use strict';
// AURIX-A17M-L2-I18N — Bloque 17M · Lote 2 · idioma centralizado en los cierres y en la entrada de Academia.
// Antes: ocho ✕ decían «Close» con la app en español, cuatro ✕ de formulario no tenían nombre (se anunciaban como
// «multiplicación») y Academia decía «Academy · Nuevo» en los dos idiomas. Ahora sale del diccionario T (ES/EN) y se
// repinta al cambiar de idioma. Rutas, analítica y la marca Aurix no cambian.
// Las estrellas de Mercado («Seguir / Dejar de seguir [activo]»), «Cerrar ficha» y el esqueleto de la fila son de P09
// (Lote 1, rama aurix/a17m-lote01): aquí no se tocan, para no duplicar ni chocar.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const acad = fs.readFileSync(path.join(root, 'academy-entry.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
console.log('AURIX-A17M-L2-I18N\n');
// Diccionario real: se evalúa el objeto T completo.
const ti = app.indexOf('const T = {');
const cx = {}; vm.createContext(cx); vm.runInContext('var T = ' + braceSlice(app, ti + 'const T = '.length - 1).replace(/^[^{]*/, '') + ';', cx);
const T = cx.T;
const has = (k, es, en) => { const a = T.es[k], b = T.en[k]; const f = (v, x) => typeof v === 'function' ? v('BTC') === x : v === x; return f(a, es) && f(b, en); };
ok('«Academia» / «Academy» y «Nuevo» / «New» (en mayúsculas por estilo: NUEVO / NEW)', has('academyTab', 'Academia', 'Academy') && has('academyNew', 'Nuevo', 'New'));
const fixed = [...html.matchAll(/<button[^>]*aria-label="Close"[^>]*>/g)].map(m => m[0]).filter(b => !/data-i18n-aria=/.test(b) && !/id="mktPrvClose"/.test(b));
ok('ningún ✕ con «Close» fijo sin traducir en index.html (la ficha de Mercado es de P09, Lote 1)', !fixed.length, fixed.length + ' sin data-i18n-aria');
ok('los cierres de reducir, aumentar, liquidez y transacción tienen nombre traducible', ['reduceClose', 'addClose', 'liquidityClose', 'txClose'].every(id => new RegExp('id="' + id + '"[^>]*data-i18n-aria="ariaCloseModal"').test(html)));
ok('Academia: textos del diccionario, repintables por applyI18n (data-i18n)', /data-i18n="academyTab"/.test(acad) && /data-i18n="academyNew"/.test(acad) && !/>Nuevo</.test(acad) && !/'Academy </.test(acad));
ok('Academia: ruta y apertura intactas', /'\/academy\/'/.test(acad) && /addEventListener\('click', abrir\)/.test(acad));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);

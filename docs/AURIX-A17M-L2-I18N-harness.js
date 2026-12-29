'use strict';
// AURIX-A17M-L2-I18N — Bloque 17M · Lote 2 · idioma centralizado en nombres accesibles y en la entrada de Academia.
// Antes: «Watch», «Unwatch», «Close» y «Loading» en inglés con la app en español; cuatro ✕ de formulario sin nombre
// (se anunciaban como «multiplicación»); la estrella de la ficha se anunciaba como símbolo; «Academy · Nuevo» fijo en
// los dos idiomas. Ahora todo sale del diccionario T (ES/EN) y se repinta al cambiar de idioma. Rutas, analítica y
// la marca Aurix no cambian.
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
ok('«Seguir BTC» / «Watch BTC»', has('wl_aria_watch', 'Seguir BTC', 'Watch BTC'));
ok('«Dejar de seguir BTC» / «Unwatch BTC»', has('wl_aria_unwatch', 'Dejar de seguir BTC', 'Unwatch BTC'));
ok('«Cerrar ficha» / «Close details»', has('mkt_close_sheet', 'Cerrar ficha', 'Close details'));
ok('«Cargando» / «Loading»', has('aria_loading', 'Cargando', 'Loading'));
ok('«Academia» / «Academy» y «Nuevo» / «New» (en mayúsculas por estilo: NUEVO / NEW)', has('academyTab', 'Academia', 'Academy') && has('academyNew', 'Nuevo', 'New'));
ok('ningún «Watch»/«Unwatch» fijo en el HTML de la fila de Mercado', !/aria-label="\$\{watched \? 'Unwatch' : 'Watch'\}/.test(app));
ok('ningún aria-label="Loading" fijo', !/aria-label="Loading"/.test(app));
const tog = app.split(".watchlist-btn[data-symbol=\"${sym}\"]`).forEach(b => {").slice(1).map(s => s.slice(0, 500));
ok('al pulsar la estrella (lista y ficha) se actualiza también el nombre accesible', tog.length === 2 && tog.every(s => /aria-label', _aurixWatchAria\(/.test(s)), tog.length);
const upd = braceSlice(app, app.indexOf('function _aurixMktUpdateWatchUI('));
ok('la estrella de la ficha lleva nombre y estado pulsado (no se anuncia como símbolo)', /setAttribute\('aria-label', _aurixWatchAria\(/.test(upd) && /setAttribute\('aria-pressed'/.test(upd));
const fixed = [...html.matchAll(/<button[^>]*aria-label="Close"[^>]*>/g)].map(m => m[0]).filter(b => !/data-i18n-aria=/.test(b));
ok('ningún ✕ con «Close» fijo sin traducir en index.html', !fixed.length, fixed.length + ' sin data-i18n-aria');
ok('los cierres de reducir, aumentar, liquidez y transacción tienen nombre traducible', ['reduceClose', 'addClose', 'liquidityClose', 'txClose'].every(id => new RegExp('id="' + id + '"[^>]*data-i18n-aria="ariaCloseModal"').test(html)));
ok('la ficha de Mercado se cierra con «Cerrar ficha»', /id="mktPrvClose"[^>]*data-i18n-aria="mkt_close_sheet"/.test(html));
ok('Academia: textos del diccionario, repintables por applyI18n (data-i18n)', /data-i18n="academyTab"/.test(acad) && /data-i18n="academyNew"/.test(acad) && !/>Nuevo</.test(acad) && !/'Academy </.test(acad));
ok('Academia: ruta y apertura intactas', /'\/academy\/'/.test(acad) && /addEventListener\('click', abrir\)/.test(acad));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);

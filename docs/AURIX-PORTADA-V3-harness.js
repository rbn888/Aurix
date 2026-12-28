'use strict';
// ═══════════════════════════════════════════════════════════════════════════
// AURIX-PORTADA-V3 — A09-03 · la portada nueva (/, /en/): modelo del escenario, HTML inicial y medición
// ═══════════════════════════════════════════════════════════════════════════
// Ejecuta el MODELO real de landing/v3.js y comprueba la tabla de Marketing y las 183 combinaciones
// (3 activos × −30…+30), los formatos ES/EN, y que el HTML generado conserva SEO, idioma y atribución.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0, fail = 0; const failed = [];
function ok(n, c, info) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; failed.push(n); console.log('  ✗ ' + n + (info ? '  →  ' + info : '')); } }

const V3 = read('landing/v3.js');
function model(lang) {
  const sb = { window: {}, document: { documentElement: { lang }, querySelector: () => null }, Element: function () {} };
  sb.window = sb; vm.createContext(sb); vm.runInContext(V3, sb); return sb.AurixV3;
}
const es = model('es'), en = model('en');
const plain = s => s.replace(/ /g, ' ').replace(/−/g, '-');

console.log('\nA · tabla de Marketing sobre 10.000 €');
const TABLA = [[0, 10, '+2,9 %', '10.290 €'], [0, -30, '-8,7 %', '9.130 €'], [1, 20, '+4,4 %', '10.440 €'], [1, -30, '-6,6 %', '9.340 €'],
  [2, 10, '+1,8 %', '10.180 €'], [2, 30, '+5,4 %', '10.540 €'], [2, -1, '-0,18 %', '9.982 €'], [1, 0, '0 %', '10.000 €']];
for (const [i, p, ve, sal] of TABLA) {
  const r = es.scenario(i, p);
  ok(`A · ${es.MODEL.es.name[i]} ${p > 0 ? '+' : ''}${p} % ⇒ ${ve} y ${sal}`, plain(es.pct(r.impact)) === ve && plain(es.money(r.balance)) === sal, plain(es.pct(r.impact)) + ' / ' + plain(es.money(r.balance)));
}

console.log('\nB · las 183 combinaciones');
{
  let n = 0, malos = [];
  for (let i = 0; i < 3; i++) for (let p = -30; p <= 30; p++) {
    n++;
    const w = es.MODEL.weights[i], r = es.scenario(i, p);
    const exacto = Math.abs(r.impact - w * p / 100) < 1e-12 && Math.abs(r.balance - (10000 + w * p)) < 1e-9;
    const signo = p === 0 ? !/[+−-]/.test(es.pct(r.impact)) : (p > 0 ? es.pct(r.impact)[0] === '+' : es.pct(r.impact)[0] === '−');
    const entero = Number.isInteger(Math.round(r.balance * 1e6) / 1e6);
    if (!exacto || !signo || !entero) malos.push(i + ':' + p);
  }
  ok('B.1 son 183 (3 activos × 61 variaciones)', n === 183);
  ok('B.2 impacto = peso × variación / 100, saldo = 10.000 × (1 + impacto / 100), signo correcto y cero sin signo', malos.length === 0, malos.join(','));
}

console.log('\nC · formatos por idioma');
ok('C.1 español: «+2,9 %» y «10.290 €» con espacio fino y signo menos tipográfico', es.pct(2.9) === '+2,9 %' && es.money(10290) === '10.290 €' && es.pct(-8.7) === '−8,7 %');
ok('C.2 inglés: «+2.9%» y «€10,290»', en.pct(2.9) === '+2.9%' && en.money(10290) === '€10,290');
ok('C.3 el modelo es uno: mismos pesos y colores en los dos idiomas', JSON.stringify(es.MODEL.weights) === '[29,22,18]' && es.MODEL.es.name[2] === 'Oro' && es.MODEL.en.name[2] === 'Gold');
ok('C.4 preguntas: «¿Y si el oro subiera un 10 %?» y «What if gold rose by 10%?»',
  es.MODEL.es.q('el oro', 10).join(' ') === '¿Y si el oro subiera un 10 %?' && en.MODEL.en.q('gold', 10).join(' ') === 'What if gold rose by 10%?');
ok('C.5 detalle: «Peso del oro · 18 %»', es.MODEL.es.detail(2, 18) === 'Peso del oro · 18 %');
ok('C.7 las lecturas que rotan salen del modelo (51 % ⇒ 10,2 %; Bitcoin −30 % ⇒ 6,6 %; oro +10 % ⇒ 1,8 %)', (() => { const r = es.MODEL.es.reads().map(plain).join(' | '); return r.includes('10,2 %') && r.includes('6,6 %') && r.includes('1,8 %') && es.MODEL.es.reads().length === 5; })());
ok('C.6 lectura de inversor: la caída del 20 % se traduce con el MISMO modelo (Apple 5,8 %, oro 3,6 %)', plain(es.MODEL.es.insight).includes('perdería un 5,8 %') && plain(es.MODEL.es.share('El oro', 18)) === 'El oro pesa el 18 % del valor: una caída del 20 % restaría un 3,6 % a la cartera.' && plain(en.MODEL.en.share('Gold', 18)) === 'Gold is 18% of the value: a 20% drop would take 3.6% off the portfolio.');

console.log('\nD · HTML inicial (/ y /en/)');
const ES = read('landing/index.html'), EN = read('landing/en/index.html');
for (const [lang, h] of [['es', ES], ['en', EN]]) {
  ok(`D.${lang} idioma, canonical y hreflang recíproco`, h.includes(`<html lang="${lang}" data-page-lang="${lang}">`) &&
    h.includes(`<link rel="canonical" href="https://aurixsystem.io/${lang === 'en' ? 'en/' : ''}">`) &&
    h.includes('hreflang="es" href="https://aurixsystem.io/"') && h.includes('hreflang="en" href="https://aurixsystem.io/en/"') && h.includes('hreflang="x-default" href="https://aurixsystem.io/"'));
  ok(`D.${lang} un solo H1 y sin noindex`, (h.match(/<h1[\s>]/g) || []).length === 1 && !/name="robots"[^>]*noindex/.test(h));
  ok(`D.${lang} la cifra inicial (69) y el resumen están en el HTML`, /id="share">69</.test(h) && plain(h).includes(lang === 'es' ? 'El 69 % está en tres posiciones. Si Apple cayera un 20 %, la cartera perdería un 5,8 %.' : '69% sits in three positions. If Apple fell 20%, the portfolio would lose 5.8%.'));
  ok(`D.${lang} estado inicial del escenario: Apple +10 % ⇒ 10.290`, h.includes(lang === 'es' ? 'Una cartera de 10.000 € subiría a 10.290 €.' : 'A €10,000 portfolio would rise to €10,290.'));
  ok(`D.${lang} descripción textual del anillo`, /<figcaption class="sr" id="ringDesc"/.test(h));
  // A11 · la V7 rotula «Cartera de ejemplo» en el panel del Dashboard (deja claro que es ilustrativo); la primera pantalla sigue sin él.
  const hero = h.slice(h.indexOf('<main id="inicio"'), h.indexOf('</main>'));
  ok(`D.${lang} sin promesas de rentabilidad, y sin «Cartera de ejemplo» en la primera pantalla`, !/rentabilidad garantizada|guaranteed return|Selecciona una posición|Sin conectar tu banco/i.test(h) && !/Cartera de ejemplo|Sample portfolio/i.test(hero));
}
console.log('\nE · atribución y enlaces');
{
  const ACQ = read('services/seo-acquisition.js');
  const ctasHtml = [...ES.matchAll(/data-cta="([a-z_]+)"/g)].map(m => m[1]);
  const lista = (ACQ.match(/var CTAS = \[([^\]]+)\]/) || [, ''])[1];
  ok('E.1 cada CTA de registro lleva data-app-link y un data-cta', /data-app-link data-cta="hero"/.test(ES) && /data-app-link data-cta="plans_free"/.test(ES) && /data-app-link data-cta="demo"/.test(ES));
  ok('E.2 la app acepta todos los CTA de la portada (lista cerrada de seo-acquisition.js)', ctasHtml.every(c => lista.includes(`'${c}'`)), ctasHtml.filter(c => !lista.includes(`'${c}'`)).join(','));
  ok('E.3 «Consultar planes» abre los planes de la app (intent=premium), sin bucle a la portada', /data-app-link data-app-intent="premium" data-cta="plans_premium"/.test(ES));
  ok('E.4 acceso, legales y soporte de producción', /data-app-login/.test(ES) && ['privacy', 'terms', 'legal-notice', 'support'].every(k => ES.includes(`data-legal-link="${k}"`)));
  ok('E.5 selector de idioma y herramientas', /class="lang-btn" data-lang="es"/.test(ES) && /class="lang-btn" data-lang="en"/.test(ES) && ES.includes('href="/herramientas/"'));
  ok('E.6 la portada usa landing/app.js (idioma, enlaces, afiliación) y v3.js', /<script src="\/app\.js\?v=/.test(ES) && /<script src="\/v3\.js\?v=/.test(ES));
}

console.log('\nF · Portada V7 (A11): orden, un solo simulador, cifras ilustrativas coherentes');
for (const [lang, h] of [['es', ES], ['en', EN]]) {
  const ids = [...h.matchAll(/<section class="wrap[^"]*" id="([a-z]+)"/g)].map(m => m[1]).join(',');
  ok(`F.${lang} orden: panel, intel, more, como y planes`, ids === 'panel,intel,more,como,planes', ids);
  ok(`F.${lang} un solo simulador, dentro del desplegable #demo`, (h.match(/id="slider"/g) || []).length === 1 && /<details class="scenario" id="demo">[\s\S]*id="slider"[\s\S]*<\/details>/.test(h));
  ok(`F.${lang} «Probar un escenario» va a #demo e Intelligence a #intel`, /class="textlink" href="#demo"/.test(h) && /<a href="#intel" data-i18n="v3.nav.intel">/.test(h));
  const cel = t => (h.match(new RegExp('<i class="t' + t + ' ', 'g')) || []).length, ago = t => (h.match(new RegExp(' g' + t + '"></i>', 'g')) || []).length;
  ok(`F.${lang} 100 celdas: hoy 29/22/18 y hace 30 días 25/21/17`, [cel('a'), cel('b'), cel('c'), cel('r')].join() === '29,22,18,31' && [ago('a'), ago('b'), ago('c'), ago('r')].join() === '25,21,17,37');
  ok(`F.${lang} la lectura histórica es la de la mayor inversión (la que mide Intelligence), no la de las tres juntas`, !/\+6 (puntos|pts)/.test(h) && (lang === 'es' ? /Apple \+4 puntos/ : /Apple \+4 pts/).test(h));
  const m = lang === 'es' ? ['16 meses más', '8 meses más', '5 meses más'] : ['16 more months', '8 more months', '5 more months'];
  ok(`F.${lang} Workspace: 3.000 de 5.000 = 60 %, faltan 2.000 ⇒ 16, 8 y 5 meses con 125, 250 y 400`, m.every(x => h.includes(x)) && [125, 250, 400].map(a => Math.ceil(2000 / a)).join() === '16,8,5' && 3000 / 5000 === 0.6);
  ok(`F.${lang} etiquetas de ejemplo: valores ilustrativos y sin «Origen» ni cuentas inventadas`, (lang === 'es' ? /valores ilustrativos|Valores ilustrativos/ : /illustrative values|Illustrative values/).test(h) && !/data-show="accounts"|Cuenta de inversión|>Origen</.test(h));
  ok(`F.${lang} sin promesas de sincronización ni importación automática`, !/sincroniza|importación automática|automatic import|syncs? your/i.test(h.slice(h.indexOf('id="panel"'), h.indexOf('id="planes"'))));
  ok(`F.${lang} el CTA de primeros pasos usa el origen demo existente`, /id="como"[\s\S]*data-app-link data-cta="demo"/.test(h));
}
ok('F.en sin formatos españoles en los bloques V7', !/\d+ %|\d\.\d{3} €/.test(EN.slice(EN.indexOf('id="panel"'), EN.indexOf('id="planes"')).replace(/<[^>]+>/g, ' ')));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log('FALLARON: ' + failed.join(' | ')); process.exit(1); }

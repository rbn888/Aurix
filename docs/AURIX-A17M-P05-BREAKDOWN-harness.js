'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-A17M-P05-BREAKDOWN-harness — 17M · P05 + acceso Free/Premium en la ventana de reparto
// ═════════════════════════════════════════════════════════════════
// 01-Producto «Ventana de reparto» y textos de Marketing: «Ver reparto», denominador «% de la cartera», un
// decimal y «<0,1 %» (nunca un cero visual para una posición que existe), centro dinámico, selección estable,
// Free con UNA pregunta y «Ver Premium» SIN servir el análisis, Premium con el escenario de las dos mayores
// categorías («Si A y B bajaran un 10 % y el resto no cambiara, tu cartera bajaría un X %»).
// Coherencia: los % de la ventana son los MISMOS que los de las tarjetas (`getInvestableDistribution`, sin
// inmuebles); el inmueble se nombra aparte, fuera del total.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-A17M-P05 — ventana de reparto\n');

const META = { stock: { label: 'Acciones', color: '#EA580C' }, crypto: { label: 'Cripto', color: '#2563EB' }, etf: { label: 'Fondos/ETF', color: '#06B6D4' },
  cash: { label: 'Liquidez', color: '#16A34A' }, metal: { label: 'Metales', color: '#CA8A04' }, real_estate: { label: 'Inmuebles', color: '#9333EA' } };
function ctx(dist, opt) {
  opt = opt || {};
  const c = { Math, Number, String, Array, Object, JSON, lang: opt.lang || 'es', TYPE_META: META,
    getInvestableDistribution: (o) => (o && o.includeNonInvestable) ? dist : dist.filter(d => !d.nonInvestable),
    _aurixPct1: v => (opt.lang === 'en' ? v.toFixed(1) + '%' : v.toFixed(1).replace('.', ',') + ' %'),
    _aurixAssessValuationCompleteness: () => ({ complete: opt.complete !== false }),
    _aurixEntLoaded: () => opt.loaded !== false, hasAurixPremiumAccess: () => !!opt.premium,
    escHtml: s => String(s), t: k => k, formatBase: v => Math.round(v) + ' €' };
  c.t = (k) => ({ compScn2: (a, b, x) => `S2(${a}|${b}|${x})`, compScn1: (a, x) => `S1(${a}|${x})`, compFreeQ: 'FREEQ', compFreeQ1: 'FREEQ1', compFreeCta: 'Ver Premium',
    compScnNote: 'NOTE', compOutside: n => `OUT(${n})` })[k] || k;
  vm.createContext(c);
  let src = '';
  for (const n of ['_aurixCompPct', '_aurixCompositionEntries', '_aurixCompositionOutside', '_aurixCompositionScenario', '_aurixCompositionReadHtml']) { try { src += fnSrc(n) + '\n'; } catch (_) {} }
  vm.runInContext(src + 'this.P = typeof _aurixCompPct === "function" ? _aurixCompPct : null; this.E = _aurixCompositionEntries; this.O = typeof _aurixCompositionOutside === "function" ? _aurixCompositionOutside : null; this.S = typeof _aurixCompositionScenario === "function" ? _aurixCompositionScenario : null; this.R = typeof _aurixCompositionReadHtml === "function" ? _aurixCompositionReadHtml : null;', c);
  return c;
}
const D = [
  { type: 'stock', valueBase: 46000, pct: 46 }, { type: 'crypto', valueBase: 26000, pct: 26 }, { type: 'cash', valueBase: 27960, pct: 27.96 },
  { type: 'metal', valueBase: 40, pct: 0.04 }, { type: 'real_estate', valueBase: 200000, pct: 0, nonInvestable: true },
];
{ const c = ctx(D);
  const E = c.E();
  ok('los % son los de las tarjetas (sin inmuebles en el denominador): Acciones 46,0 %', E.length && E[0].type === 'stock' && Math.abs(E[0].pct - 46) < 1e-9, JSON.stringify(E.map(e => e.type + ':' + e.pct)));
  ok('una posición diminuta (0,04 %) sigue en el reparto, no desaparece', E.some(e => e.type === 'metal'));
  ok('el inmueble no entra en el anillo…', !E.some(e => e.type === 'real_estate'));
  ok('…y se nombra aparte, fuera del total', !!c.O && c.O().length === 1 && c.O()[0].label === 'Inmuebles');
  ok('«<0,1 %» para un peso positivo diminuto; un decimal para el resto', !!c.P && c.P(0.04) === '<0,1 %' && c.P(46) === '46,0 %' && c.P(0) === '0,0 %'); }
{ const c = ctx(D, { lang: 'en' });
  ok('EN: «<0.1%»', !!c.P && c.P(0.04) === '<0.1%'); }

// Escenario Premium: dos mayores categorías que se mueven con el mercado (la liquidez no «cae»).
{ const c = ctx(D);
  const s = c.S && c.S(c.E());
  ok('escenario: Acciones y Cripto (las dos mayores sin contar la liquidez), −10 % ⇒ −7,2 % de la cartera',
    !!s && s.names.join('|') === 'Acciones|Cripto' && Math.abs(s.pct - 7.2) < 1e-9, JSON.stringify(s)); }
{ const c = ctx([{ type: 'stock', valueBase: 60, pct: 60 }, { type: 'crypto', valueBase: 40, pct: 40 }]);
  const s = c.S && c.S(c.E());
  ok('dos categorías que suman el 100 %: sin la conclusión trivial, escenario de la mayor (−6,0 %)', !!s && s.names.join('|') === 'Acciones' && Math.abs(s.pct - 6) < 1e-9, JSON.stringify(s)); }
{ const c = ctx([{ type: 'stock', valueBase: 70, pct: 70 }, { type: 'cash', valueBase: 30, pct: 30 }]);
  const s = c.S && c.S(c.E());
  ok('una sola categoría de mercado: texto de una (−7,0 %)', !!s && s.names.length === 1 && Math.abs(s.pct - 7) < 1e-9, JSON.stringify(s)); }
{ const c = ctx([{ type: 'cash', valueBase: 100, pct: 100 }]);
  ok('sólo liquidez: sin escenario', !!c.S && c.S(c.E()) === null); }
{ const c = ctx(D, { complete: false });
  ok('valoración incompleta: sin escenario (nunca sobre un universo a medias)', !!c.S && c.S(c.E()) === null); }

// Acceso: Premium ve la lectura; Free una pregunta y «Ver Premium» sin una sola cifra del escenario.
{ const c = ctx(D, { premium: true });
  const h = c.R ? c.R(c.E()) : '';
  ok('Premium: «Si Acciones y Cripto bajaran un 10 % y el resto no cambiara, tu cartera bajaría un 7,2 %»', /S2\(Acciones\|Cripto\|7,2 %\)/.test(h) && /NOTE/.test(h), h); }
{ const c = ctx(D, { premium: false });
  const h = c.R ? c.R(c.E()) : '';
  ok('Free: una pregunta y un solo botón «Ver Premium»', /FREEQ/.test(h) && (h.match(/data-comp-premium/g) || []).length === 1 && /Ver Premium/.test(h), h);
  ok('Free: el análisis NO se sirve (ni 7,2 ni los nombres del escenario en el HTML)', !/7,2|S2\(|S1\(/.test(h), h); }
// REVIEW 29-12 · Free sólo ve la pregunta que Premium sabe contestar.
{ const c = ctx([{ type: 'crypto', valueBase: 100, pct: 100 }], { premium: false });
  ok('REVIEW · cartera 100 % en una categoría: Free no recibe una pregunta sin respuesta', c.R(c.E()) === ''); }
{ const c = ctx(D, { premium: false, complete: false });
  ok('REVIEW · valoración incompleta: tampoco la pregunta de Free', c.R(c.E()) === ''); }
{ const c = ctx([{ type: 'stock', valueBase: 60, pct: 60 }, { type: 'crypto', valueBase: 40, pct: 40 }], { premium: false });
  ok('REVIEW · dos que suman el 100 %: Free pregunta por la mayor (como contesta Premium)', /FREEQ1/.test(c.R(c.E())) && !/>FREEQ</.test(c.R(c.E()))); }
ok('REVIEW · la lista de activos usa la cantidad utilizable del reparto', /_aurixUsableQuantity\(a && a\.qty\)/.test(fnSrc('_aurixCompositionAssets')));
{ const c = ctx(D, { loaded: false });
  ok('plan sin resolver: ni lectura ni venta (no se enseña ni se vende dos veces)', !!c.R && c.R(c.E()) === ''); }

// Contrato de la ventana
ok('«Ver reparto» como etiqueta visible del círculo del Panel (ES/EN)', /compositionView:\s+'Ver reparto'/.test(app) && /compositionView:\s+'View breakdown'/.test(app) && /data-i18n="compositionView"/.test(html));
ok('denominador visible «% de la cartera» / «% of portfolio»', /compositionDenom:\s+'% de la cartera'/.test(app) && /compositionDenom:\s+'% of portfolio'/.test(app) && /id="compositionDenom"/.test(html));
ok('un solo botón de cerrar (fuera el «Cerrar» duplicado del pie)', !/id="compositionCloseBtn"/.test(html));
ok('la leyenda son botones seleccionables con aria-pressed (toque, Intro o Espacio)', /class="acl-row"[^`]*aria-pressed/.test(fnSrc('renderCompositionModalDonut')));
ok('selección estable: un clic fija, repetirlo la quita; el paso del cursor sólo previsualiza', /_aurixCompSel = \(_aurixCompSel === type\) \? null : type;/.test(app));
ok('Escape cierra primero la selección y después la ventana', /if \(_aurixCompSel\) \{ _aurixCompositionSelect\(_aurixCompSel\); return; \}/.test(app));
ok('el centro dice la categoría (seleccionada, bajo el cursor o la principal) y su %, no «100 %»', !/center-val">100%</.test(fnSrc('renderCompositionModalDonut')) && /function _aurixCompositionCenter\(/.test(app));
ok('móvil: «Ver reparto» abre la misma ventana desde la distribución', /id="compositionOpenMobile"/.test(html) && !/window\.innerWidth <= 768\) return;   \/\/ desktop only/.test(fnSrc('openCompositionModal')));

// ── Cierre 17M (30-12) ──
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
ok('cierre §4 · si los % visibles (un decimal) no suman 100,0 se explica el redondeo; el cálculo usa los pesos completos',
  /Math\.abs\(entries\.reduce\(\(s, e\) => s \+ Number\(e\.pct\.toFixed\(1\)\), 0\) - 100\) > 0\.05 \? '<li class="acl-out acl-round">'/.test(fnSrc('renderCompositionModalDonut'))
  && /compRound:\s+'Porcentajes redondeados a un decimal/.test(app) && /compRound:\s+'Rounded to one decimal/.test(app));
{ const c = ctx([{ type: 'stock', valueBase: 50740, pct: 50.74 }, { type: 'crypto', valueBase: 38740, pct: 38.74 }, { type: 'cash', valueBase: 10520, pct: 10.52 }], { premium: true });
  const sc = c.S(c.E());
  ok('cierre §4 · 50,74 % + 38,74 % ⇒ 8,948 % con pesos completos, publicado «8,9 %»', !!sc && Math.abs(sc.pct - 8.948) < 1e-9 && c.P(sc.pct) === '8,9\u202f%', JSON.stringify([sc, c.P(sc && sc.pct)])); }
ok('cierre · Premium → Free con la ventana ABIERTA: el cambio de plan la repinta (la lectura Premium se retira)',
  /if \(ov && ov\.classList\.contains\('open'\)\) renderCompositionModalDonut\(true\);/.test(fnSrc('_aurixEntApplyToUi')));
ok('cierre §1 · un solo desplazamiento: la ventana se desplaza con cabecera fija; el cuerpo no se recorta',
  /#compositionOverlay \.modal--composition \{ overflow-y: auto;/.test(css) && /#compositionOverlay \.modal--composition > \.modal-header \{ position: sticky; top: 0;/.test(css)
  && /#compositionOverlay \.aurix-composition-body \{ overflow: visible; flex: 0 0 auto; \}/.test(css));
ok('cierre §1 · horizontal: anillo al alto útil (cabecera, márgenes y áreas seguras descontados) y tabla al lado',
  /@media \(max-height: 560px\) \{[\s\S]{0,600}--acc-d: clamp\(96px, calc\(100dvh - 150px - env\(safe-area-inset-top, 0px\) - env\(safe-area-inset-bottom, 0px\)\), 220px\)/.test(css));
ok('cierre · centrada por encima de la barra, con 12 px + áreas seguras en los cuatro lados',
  /#compositionOverlay \{ align-items: center; padding: calc\(env\(safe-area-inset-top, 0px\) \+ 12px\)/.test(css)
  && /#compositionOverlay > \.modal--composition \{ max-height: calc\(100dvh - 24px - env\(safe-area-inset-top, 0px\) - env\(safe-area-inset-bottom, 0px\)\); \}/.test(css));
ok('REVIEW · la trampa de foco cede al paywall real (body.aurix-premium-lock), como Escape',
  (app.match(/if \(document\.body && document\.body\.classList\.contains\('aurix-premium-lock'\)\) return;/g) || []).length >= 2 && !/pgw-overlay\.open, #premiumOverlay\.open/.test(app));
ok('cierre · sonda de navegador de la ventana (tamaños, horizontal, teclado, Free/Premium, universos)', fs.existsSync(path.join(root, 'scripts', 'aurix-a17m-composition-probe.mjs')));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

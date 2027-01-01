'use strict';
// AURIX-CHART-TIME-AXIS-harness — v967 · eje de tiempo del gráfico patrimonial (escritorio y tablet). Cada marca va
// sobre un PUNTO REAL de la curva con su propia hora (nunca una fecha interpolada: con huecos, el eje no puede mentir
// sobre cuándo ocurrió cada tramo). Ejecuta los bytes reales de `_aurixTimeAxisLabels`.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
function braceSlice(i) { let k = app.indexOf('{', i), d = 0; for (; k < app.length; k++) { const c = app[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return app.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(i); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
console.log('AURIX-CHART-TIME-AXIS — marcas de tiempo sobre puntos reales\n');
function run(pts, px, range, lang) { const c = { Date, Number, String, Math, Set, Infinity, lang: lang || 'es' }; vm.createContext(c); vm.runInContext(fnSrc('_aurixTimeAxisLabels'), c); return c._aurixTimeAxisLabels(pts, px, range, 1000); }
const spans = h => [...h.matchAll(/<span class="wsc-xlab([^"]*)" style="left:([\d.]+)%">([^<]+)<\/span>/g)].map(m => ({ cls: m[1].trim(), left: +m[2], txt: m[3] }));
const T0 = Date.UTC(2026, 11, 31, 8, 0);
// 24H: 96 puntos cada 15 min, x lineal 60..910
const P24 = Array.from({ length: 96 }, (_, i) => ({ time: T0 + i * 15 * 60000, value: 100 + i }));
const X24 = P24.map((_, i) => ({ x: 60 + i * (850 / 95), y: 100 }));
{ const s = spans(run(P24, X24, '24h'));
  ok('1 · 24H: cuatro marcas con la hora', s.length === 4 && s.every(x => /^\d\d:\d\d$/.test(x.txt)), JSON.stringify(s));
  ok('1b · cada marca está EXACTAMENTE sobre un punto dibujado (misma x que un vértice)', s.every(x => X24.some(p => Math.abs(p.x / 10 - x.left) < 0.006)));
  ok('1c · la primera se alinea a la izquierda y la última a la derecha (no se salen de la caja)', s[0].cls === 'wsc-xlab-first' && s[3].cls === 'wsc-xlab-last'); }
// Hueco: 20 h sin datos en medio ⇒ el renderer comprime el eje; la marca del medio NO puede inventar una hora del hueco
{ const pts = [...Array.from({ length: 10 }, (_, i) => ({ time: T0 + i * 15 * 60000 })), ...Array.from({ length: 10 }, (_, i) => ({ time: T0 + 22 * 36e5 + i * 15 * 60000 }))];
  const px = pts.map((_, i) => ({ x: 60 + i * (850 / 19) }));
  const s = spans(run(pts, px, '24h'));
  const gapStart = T0 + 9 * 15 * 60000, gapEnd = T0 + 22 * 36e5;
  const hhmm = t => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const real = new Set(pts.map(p => hhmm(p.time)));
  ok('2 · con un hueco, todas las horas del eje son horas de puntos REALES (ninguna inventada dentro del hueco)', s.length >= 2 && s.every(x => real.has(x.txt)), JSON.stringify(s.map(x => x.txt))); }
// Formatos por rango
{ const mk = (n, step) => ({ p: Array.from({ length: n }, (_, i) => ({ time: T0 + i * step })), x: Array.from({ length: n }, (_, i) => ({ x: 60 + i * (850 / (n - 1)) })) });
  const d7 = mk(50, 3.4 * 36e5), d30 = mk(60, 12 * 36e5), y1 = mk(150, 864e5);
  const a = spans(run(d7.p, d7.x, '7d')), b = spans(run(d30.p, d30.x, '30d')), c = spans(run(y1.p, y1.x, '1y')), e = spans(run(y1.p, y1.x, 'all', 'en'));
  ok('3 · 7D: día de la semana y día («jue 31»)', a.length >= 3 && a.every(x => /^[a-záéíóú]{2,4}\.? \d{1,2}$/i.test(x.txt)), JSON.stringify(a.map(x => x.txt)));
  ok('3b · 30D: día y mes («31 dic»)', b.length >= 3 && b.every(x => /^\d{1,2} [a-z]{3,4}$/i.test(x.txt)), JSON.stringify(b.map(x => x.txt)));
  ok('3c · 1A: mes y año («dic 26»)', c.length >= 3 && c.every(x => /^[a-z]{3,4} \d\d$/i.test(x.txt)), JSON.stringify(c.map(x => x.txt)));
  ok('3d · en inglés, el formato inglés («Dec 26»)', e.length >= 3 && e.every(x => /^[A-Z][a-z]{2,3} \d\d$/.test(x.txt)), JSON.stringify(e.map(x => x.txt))); }
// Marcas repetidas se omiten (p. ej. TOTAL de pocos días con formato de mes)
{ const p = Array.from({ length: 30 }, (_, i) => ({ time: Date.UTC(2026, 11, 10) + i * 36e5 })), x = p.map((_, i) => ({ x: 60 + i * 29 }));
  const s = spans(run(p, x, 'all'));
  ok('4 · una marca que se repetiría (mismo mes) se omite: nunca dos iguales', s.length === 1, JSON.stringify(s.map(q => q.txt))); }
{ const p = Array.from({ length: 97 }, (_, i) => ({ time: T0 + i * 15 * 60000 })), x = p.map((_, i) => ({ x: 60 + i * (850 / 96) }));
  const s = spans(run(p, x, '24h'));
  ok('4b · 24H: el principio y el final (misma hora, ayer y hoy) se muestran los dos', s.length === 4 && s[0].txt === s[3].txt, JSON.stringify(s.map(q => q.txt))); }
ok('5 · sin datos suficientes, no se pinta nada', run([{ time: T0 }], [{ x: 1 }], '24h') === '' && run([], [], '24h') === '');
ok('6 · sólo escritorio y tablet (en móvil no hay eje)', /const _xLabels = \(_yAxisOn && rc\.ok && typeof _aurixTimeAxisLabels === 'function'\)/.test(app) && /\(_xLabels \? '<div class="wsc-xlabs">' \+ _xLabels \+ '<\/div>' : ''\)/.test(app));
ok('7 · mismo estilo que las cifras del eje Y (tipografía de la app, 11 px) y alineación de extremos',
  /\.hero-right \.wsc-xlab \{[^}]*font: 500 11px\/1 var\(--font-sans/.test(css) && /\.hero-right \.wsc-xlab\.wsc-xlab-last  \{ transform: translateX\(-100%\); \}/.test(css));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

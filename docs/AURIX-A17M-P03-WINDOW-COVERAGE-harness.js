'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-A17M-P03-WINDOW-COVERAGE-harness — 17M · P03 (fechas y cobertura)
// ═════════════════════════════════════════════════════════════════
// Inteligencia decía «En 30 días» y «hace 30 días» con una serie que empezaba el 4 de diciembre (cuatro
// observaciones). Se distingue la ventana ELEGIDA del intervalo MEDIDO: si la serie no cubre la ventana,
// se dice desde cuándo; y siempre se publica «Del A al B · N observaciones».
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-A17M-P03 — ventana elegida frente a intervalo medido\n');

const NOW = new Date(2026, 11, 29, 18, 0).getTime(), D = 864e5;
function ctx() {
  const c = { Math, Number, String, Date,
    _intv21Now: () => NOW,
    _intccDate: ts => { const d = new Date(ts); return d.getDate() + ' ' + ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][d.getMonth()]; },
    _intv4T: (k, ...a) => a.length ? k + '(' + a.join('|') + ')' : k };
  vm.createContext(c);
  let src = fnSrc('_intv22WinLead');
  try { src += '\n' + fnSrc('_intv17Covers') + '\n' + fnSrc('_intv17Ago') + '\n' + fnSrc('_intv17Coverage'); } catch (_) {}
  vm.runInContext(src + '\nthis.L = _intv22WinLead; this.A = typeof _intv17Ago === "function" ? _intv17Ago : null; this.C = typeof _intv17Coverage === "function" ? _intv17Coverage : null;', c);
  return c;
}
const c = ctx();
ok('serie que cubre los 30 días ⇒ «En 30 días»', c.L('30d', NOW - 30 * D + 3600e3) === 'intv22_in_30d');
ok('P03 · serie que empieza el 4 dic en la ventana de 30 días ⇒ «Desde el 4 dic», nunca «En 30 días»',
  c.L('30d', new Date(2026, 11, 4, 9).getTime()) === 'intv22_since(4 dic)', c.L('30d', new Date(2026, 11, 4, 9).getTime()));
ok('REVIEW · 7 días con sólo 5,6 días medidos ⇒ «Desde el …», nunca «En 7 días»', /^intv22_since\(/.test(c.L('7d', NOW - 5.6 * D)), c.L('7d', NOW - 5.6 * D));
ok('REVIEW · la identidad del memo de Evolución/Explora incluye el modo privado', /_aurixPrivOn\(\)\) \? 'p' : ''\)/.test(fnSrc('_intv22Ident')));
ok('7 días con datos desde hace 7 días ⇒ «En 7 días»', c.L('7d', NOW - 7 * D + 7200e3) === 'intv22_in_7d');
ok('P03 · las respuestas dicen «el 4 dic» en vez de «hace 30 días» cuando la serie empieza después',
  !!c.A && c.A('30d', new Date(2026, 11, 4, 9).getTime()) === 'intv17_ago_on(4 dic)' && c.A('30d', NOW - 30 * D + 3600e3) === 'intv22_ago_30d');
ok('P03 · cobertura visible: «Del 4 dic al 29 dic · 4 observaciones»',
  !!c.C && c.C(new Date(2026, 11, 4, 9).getTime(), NOW, 4) === 'intv17_cov(4 dic|29 dic|4)');
ok('la tarjeta de Evolución publica la línea de cobertura y el titular con la fecha real de inicio',
  /class="intv17-cov"[^>]*>\$\{esc\(_intv17Coverage\(st\.a\.ts, st\.b\.ts, g\.pts\.length\)\)\}/.test(app));
ok('las tres respuestas de Explora usan la fecha real (nunca «hace N días» a ciegas)',
  (app.match(/const ago = _intv17Ago\(s\.win, s\.pts\[0\]\.ts\);/g) || []).length >= 2 && !/const ago = _intv4T\('intv22_ago_' \+ s\.win\);/.test(app));
ok('ES/EN', /intv17_cov: \(a, b, n\) => `Del \$\{a\} al \$\{b\} · \$\{n\} observaciones`/.test(app) && /intv17_cov: \(a, b, n\) => `\$\{a\} to \$\{b\} · \$\{n\} observations`/.test(app)
  && /intv17_ago_on: d => `el \$\{d\}`/.test(app) && /intv17_ago_on: d => `on \$\{d\}`/.test(app));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

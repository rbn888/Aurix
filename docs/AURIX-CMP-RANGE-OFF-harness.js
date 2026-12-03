'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-CMP-RANGE-OFF-harness — v876 · P1-19
// ════════════════════════════════════════════════════════════════════════════
// CONTRATO: en el Comparador, cada periodo sin rentabilidad certificada se pinta desactivado
// (aria-disabled + explicación) y no se puede elegir; los seis periodos siguen visibles y el
// periodo activo nunca se desactiva. El estado inicial «sin comparación» no cambia.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }

let pass = 0, fail = 0;
function ok(n, c, extra) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } }

const cx = { ready: [], active: 'all', calls: [] };
cx._aurixCmpEnabled = () => true;
cx._intv14CmpState = () => ({ range: cx.active, benchmarkId: null });
cx._aurixComparisonSync = r => { cx.calls.push(r); return { state: cx.ready.indexOf(r) !== -1 ? 'ready' : 'no_return' }; };
cx._intv4T = k => k;
cx._intv14CmpWhyHtml = () => '';
cx._aurixCmpRecent = () => [];
cx._aurixCmpBenchmark = () => null;
cx._aurixCmpLabel = () => '';
vm.createContext(cx);
vm.runInContext("const _AURIX_CMP_RANGES = Object.freeze(['24h','7d','30d','90d','1y','all']);"
  + "const _AURIX_CMP_STATE = { OFF: 'off', READY: 'ready', NO_RETURN: 'no_return' };"
  + "const _AURIX_CMP_GROUPS = []; const _AURIX_CMP_CATALOG = [];"
  + fnSrc('_intv14ComparatorHtml') + '; this.html = _intv14ComparatorHtml;', cx);
const esc = s => String(s);
const btn = (h, r) => { const m = h.match(new RegExp('<button[^>]*data-cmp-range="' + r + '"[^>]*>')); return m ? m[0] : ''; };

console.log('AURIX-CMP-RANGE-OFF — periodos sin rentabilidad certificada\n');

cx.ready = ['24h', '7d']; cx.active = '24h';
let h = cx.html(esc, { state: 'no_return', range: '24h' });
ok('1 · siguen los seis periodos', (h.match(/data-cmp-range="/g) || []).length === 6);
ok('2 · 30D, 3M, 1A y TOTAL sin datos ⇒ desactivados con explicación',
  ['30d', '90d', '1y', 'all'].every(r => /aria-disabled="true"/.test(btn(h, r)) && /title="cmp_range_off"/.test(btn(h, r)) && /is-off/.test(btn(h, r))));
ok('3 · 7D con datos ⇒ activo', !/aria-disabled/.test(btn(h, '7d')));
ok('4 · el periodo elegido nunca se desactiva', !/aria-disabled/.test(btn(h, '24h')) && /is-active/.test(btn(h, '24h')));

cx.ready = []; cx.active = 'all';
h = cx.html(esc, { state: 'no_return', range: 'all' });
ok('5 · sin ningún periodo certificado, el activo (TOTAL) sigue elegible', !/aria-disabled/.test(btn(h, 'all')) && /aria-disabled/.test(btn(h, '24h')));

cx.ready = ['24h', '7d', '30d', '90d', '1y', 'all']; cx.active = '1y'; cx.calls = [];
// Los botones se construyen antes de bifurcar por estado: basta el camino corto.
h = cx.html(esc, { state: 'no_return', range: '1y' });
ok('6 · todos certificados ⇒ ninguno desactivado', !/aria-disabled/.test(h));
ok('7 · una consulta por periodo no activo (5), no más', cx.calls.length === 5, cx.calls.length);

const click = app.slice(app.indexOf("const rb = t.closest('[data-cmp-range]');"), app.indexOf("const rb = t.closest('[data-cmp-range]');") + 600);
ok('8 · el clic en un periodo desactivado no cambia nada', /if \(rb\.getAttribute\('aria-disabled'\) === 'true'\) return;/.test(click)
  && click.indexOf("aria-disabled") < click.indexOf('_intv14CmpSetState'));
ok('9 · textos en es y en', /cmp_range_off: 'Aún no hay rentabilidad certificada para este periodo'/.test(app) && /cmp_range_off: 'No certified return for this period yet'/.test(app));
ok('10 · el estado inicial sigue sin comparación', /const def = \{ range: 'all', benchmarkId: null \};/.test(fnSrc('_intv14CmpState')) && /return \{ range: _intv14CmpDefaultRange\(\), benchmarkId: null \};/.test(fnSrc('_intv14CmpState')));

ok('11 · la ayuda no cuenta índices: el catálogo trae también ETF, acciones, cripto y oro',
  /wscmp_sub:\s*'[^']*Todas las referencias se publican como rentabilidad de precio/.test(app)
  && /wscmp_sub:\s*'[^']*All benchmarks are published as price return/.test(app)
  && !/Los cuatro índices|All four are published/.test(app));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);

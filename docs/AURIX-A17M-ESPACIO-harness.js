'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-A17M-ESPACIO-harness — Bloque 17M · lote 4 (Espacio)
// ════════════════════════════════════════════════════════════════════════════
// Ejecuta los owners REALES extraídos de app.js (diccionario incluido) con un
// DOM mínimo. Cada sección es un requisito del lote y nació en rojo:
//   P10 — con un documento, «Abrir [nombre]» y «Crear otro»; nunca «1 guardado(s)».
//   P11 — comparador sin referencia: «Elige con qué comparar tu cartera».
//   P12 — Escenarios: «Guardar escenario B», separado de «Guardar comparación».
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(ROOT, 'app.js'), 'utf8');

let pass = 0, fail = 0;
function ok(n, c, info) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (info ? '  [' + info + ']' : '')); } }
function block(start, open) {
  const i = app.indexOf(start); if (i < 0) return null;
  let k = app.indexOf(open, i + start.length - 1), d = 0; const close = open === '{' ? '}' : ')';
  for (; k < app.length; k++) { if (app[k] === open) d++; else if (app[k] === close) { d--; if (!d) { k++; break; } } }
  return app.slice(i, k);
}
function fnSrc(n) {
  const s = 'function ' + n + '('; const i = app.indexOf(s);
  if (i < 0) return null;
  let p = app.indexOf('(', i), pd = 0;
  for (; p < app.length; p++) { if (app[p] === '(') pd++; else if (app[p] === ')') { pd--; if (!pd) { p++; break; } } }
  let k = app.indexOf('{', p), d = 0;
  for (; k < app.length; k++) { if (app[k] === '{') d++; else if (app[k] === '}') { d--; if (!d) { k++; break; } } }
  return app.slice(i, k);
}
const T = (function () { const sb = {}; vm.createContext(sb); vm.runInContext(block('const T = {', '{') + ';this.T = T;', sb); return sb.T; })();

console.log('AURIX-A17M-ESPACIO — Bloque 17M · lote 4\n');

// ── P10 · un documento ───────────────────────────────────────────────────────
console.log('P10 · con un documento, «Abrir [nombre]» y «Crear otro»');
['es', 'en'].forEach(L => {
  const bad = Object.keys(T[L]).filter(k => typeof T[L][k] === 'string' && /\(s\)/.test(T[L][k]) && /^ws/.test(k));
  ok(`P10.${L}.0 ningún texto de Espacio con «(s)»`, bad.length === 0, bad.join(','));
});
function p10Sandbox(L, docs, last) {
  const calls = { choice: null, pick: null, open: [], menu: null };
  const sb = {
    lang: L, T, t: k => T[L][k], String, Number, Object, Array, JSON, Math, Date,
    localStorage: { getItem: () => JSON.stringify(last ? { budget: last } : {}), setItem() {} },
    _wshWriteStore() {}, _WSH_LASTDOC_KEY: 'aurix_ws_lastdoc_v1',
    _WS_NEW_DOC: '__new__',
    _WS_CAT_DOCTYPE: { budget: 'monthly_budget', scenario: 'scenario_compare' },
    _WSPL_TYPES: { monthly_budget: {} },
    _wsTypeLabel: () => L === 'es' ? 'Presupuesto' : 'Budget',
    _wsCapDocs: () => docs.slice(),
    _wsSaveCandidates: () => docs.slice(),
    _wsChoiceModal: o => { calls.choice = o; },
    _wsPickDocModal: o => { calls.pick = o; },
    _wsCapOpenDoc: (cat, id, origin) => { calls.open.push({ cat, id, origin }); },
    _wsOpenTool: (k, id) => { calls.open.push({ cat: k, id, origin: 'tool' }); },
    _wsToolStateType: () => 'monthly_budget', _wsToolActive: 'budget',
    _wsToolSaveError() {},
    _wsIsPinned: () => false, _wsIsDashTool: () => false, _wsIsToolCapRef: () => false,
    _wsPopoverMenu: (a, id, items) => { calls.menu = items; },
  };
  vm.createContext(sb);
  ['_wsLastDocOf', '_wsTplEntry', '_wsCapMenu', '_wsToolOpenSaved', '_wsOpenSavedPick', '_wsOpenSavedLabel']
    .forEach(n => { const s = fnSrc(n); if (s) vm.runInContext(s, sb); });
  return { sb, calls };
}
const ONE = [{ id: 'd1', kind: 'workspace', name: 'Enero 2027', meta: 'hace 2 días', dashable: true, onDash: false }];
const THREE = [ONE[0], { id: 'd2', kind: 'workspace', name: 'Febrero', meta: 'hace 1 h', dashable: true },
  { id: 'd3', kind: 'workspace', name: 'Marzo', meta: 'ayer', dashable: true }];
['es', 'en'].forEach(L => {
  const openLbl = L === 'es' ? 'Abrir Enero 2027' : 'Open Enero 2027';
  const otherLbl = L === 'es' ? 'Crear otro' : 'Create another';
  // Catálogo con uno: «Abrir [nombre]» primero y «Crear otro»; nunca el recuento.
  let x = p10Sandbox(L, ONE);
  vm.runInContext("_wsTplEntry('budget')", x.sb);
  const ch = x.calls.choice;
  const labels = ch ? ch.options.map(o => o.label) : [];
  ok(`P10.${L}.1 catálogo con uno: «${openLbl}» y «${otherLbl}»`, labels[0] === openLbl && labels[1] === otherLbl && labels.length === 2, labels.join(' | '));
  ok(`P10.${L}.2 catálogo con uno: el texto no cuenta guardados`, ch && !/\b1\b|guardad|saved|\(s\)/.test(ch.text || '') && (ch.text || '').indexOf('Enero 2027') >= 0, ch && ch.text);
  if (ch && ch.options[0]) { ch.options[0].run(); }
  ok(`P10.${L}.3 «Abrir [nombre]» abre ESE documento sin pasar por un selector`, x.calls.open.length === 1 && x.calls.open[0].id === 'd1' && !x.calls.pick, JSON.stringify(x.calls.open));
  x = p10Sandbox(L, ONE); vm.runInContext("_wsTplEntry('budget')", x.sb);
  if (x.calls.choice && x.calls.choice.options[1]) x.calls.choice.options[1].run();
  ok(`P10.${L}.4 «${otherLbl}» abre uno nuevo`, x.calls.open.length === 1 && x.calls.open[0].id === '__new__');
  // Catálogo con varios: recuento en plural correcto y selector con fecha y último abierto.
  x = p10Sandbox(L, THREE, 'd3'); vm.runInContext("_wsTplEntry('budget')", x.sb);
  const t3 = x.calls.choice ? x.calls.choice.text : '';
  ok(`P10.${L}.5 catálogo con tres: «3 …» sin «(s)»`, /3/.test(t3) && !/\(s\)/.test(t3), t3);
  const o2 = x.calls.choice && x.calls.choice.options[1]; if (o2) o2.run();
  const pk = x.calls.pick;
  ok(`P10.${L}.6 con varios, selector con fecha y el último abierto señalado`, pk && pk.docs.length === 3
    && pk.docs.every(d => d.meta) && pk.docs.filter(d => d.meta.indexOf(T[L].wscap_last_used || '\u0000') >= 0).length === 1
    && pk.docs.find(d => d.id === 'd3').meta.indexOf(T[L].wscap_last_used || '\u0000') >= 0, pk && pk.docs.map(d => d.meta).join(' | '));
  // Mi espacio · menú ⋯: con uno, «Abrir [nombre]» y «Crear otro».
  x = p10Sandbox(L, ONE);
  const anchor = { closest: () => ({ getAttribute: () => 'budget', click() {} }) };
  x.sb.__a = anchor; vm.runInContext("_wsCapMenu(__a, 'tool:budget')", x.sb);
  const ml = (x.calls.menu || []).map(i => i.label);
  ok(`P10.${L}.7 menú de Mi espacio con uno: «${openLbl}» y «${otherLbl}»`, ml[0] === openLbl && ml.indexOf(otherLbl) > 0, ml.join(' | '));
  x = p10Sandbox(L, THREE); x.sb.__a = anchor; vm.runInContext("_wsCapMenu(__a, 'tool:budget')", x.sb);
  const ml3 = (x.calls.menu || []).map(i => i.label);
  ok(`P10.${L}.8 menú con varios: «Abrir» genérico y «${otherLbl}»`, ml3[0] === T[L].wsh_proj_open && ml3.indexOf(otherLbl) > 0, ml3.join(' | '));
  // Dentro de la herramienta: con uno, se abre sin selector vacío.
    x = p10Sandbox(L, THREE); x.calls.choice = null; vm.runInContext("_wsTplEntry('budget')", x.sb); if (x.calls.choice) x.calls.choice.options[1].run();
  ok(`P10.${L}.6b sin último recordado no se señala ninguno`, x.calls.pick && x.calls.pick.docs.every(d => d.meta.indexOf(T[L].wscap_last_used) < 0));
  x = p10Sandbox(L, ONE); vm.runInContext('_wsToolOpenSaved()', x.sb);
  ok(`P10.${L}.9 herramienta con uno: «Abrir guardado» no abre un selector con el botón desactivado`, !x.calls.pick && x.calls.open.length === 1 && x.calls.open[0].id === 'd1');
});
// La tarjeta de Mi espacio con un documento: nombre y última edición, y la acción en su nombre accesible.
ok('P10.10 tarjeta con uno: meta = nombre del documento y fecha; aria «Abrir [nombre]»',
  /it\.docs\.length === 1[\s\S]{0,200}docs\[0\]\.name[\s\S]{0,120}docs\[0\]\.meta/.test(app)
  && /wscap_open_doc[\s\S]{0,80}it\.docs\[0\]\.name/.test(app));

// ── P11 · comparador sin referencia ─────────────────────────────────────────
console.log('\nP11 · comparador sin referencia: «Elige con qué comparar tu cartera»');
['es', 'en'].forEach(L => {
  const sb = { t: k => T[L][k], String, _intv4Perimeter: x => x, _aurixCmpLabel: b => b && b.name };
  vm.createContext(sb);
  ['_intv4T', '_intv14CmpA11y'].forEach(n => { const src = fnSrc(n); if (src) vm.runInContext(src, sb); });
  const has = typeof sb._intv14CmpA11y === 'function';
  const A = (bm, other) => has ? vm.runInContext('_intv14CmpA11y(' + JSON.stringify(bm) + ',' + other + ')', sb) : vm.runInContext(
    // la línea de base: lo que main calcula hoy, literal
    "_intv4T('cmp_a11y', _intv4T('cmp_mine'), " + JSON.stringify(bm) + " ? _aurixCmpLabel(" + JSON.stringify(bm) + ") : _intv4T('cmp_none'))", sb);
  const none = A(null, false), wait = A({ name: 'S&P 500' }, false), ready = A({ name: 'S&P 500' }, true);
  const prompt = L === 'es' ? 'Elige con qué comparar tu cartera' : 'Choose what to compare your portfolio with';
  ok(`P11.${L}.1 sin referencia no anuncia una comparación «con Sin comparación»`, none.indexOf(T[L].cmp_none) < 0 && none.indexOf(prompt) >= 0, none);
  ok(`P11.${L}.2 con referencia pero sin dos series válidas no anuncia la comparación`, !/(entre|between) .* (y|and) S&P 500/.test(wait) && wait.indexOf('S&P 500') >= 0, wait);
  ok(`P11.${L}.3 con dos series válidas, la frase de siempre`, ready === T[L].cmp_a11y(T[L].cmp_mine, 'S&P 500'), ready);
  ok(`P11.${L}.4 texto visible «${prompt}» en el diccionario`, T[L].cmp_pick_prompt === prompt);
});
const cmpHtml = fnSrc('_intv14ComparatorHtml') || '';
ok('P11.5 la tarjeta pinta el aviso visible sólo sin referencia elegida', /!st\.benchmarkId \?[^\n]{0,40}data-cmp-pick-prompt[\s\S]{0,120}cmp_pick_prompt/.test(cmpHtml));
ok('P11.6 el nombre accesible sale del owner nuevo, no de «cmp_none»', /_intv14CmpA11y\(bm, hasOther\)/.test(cmpHtml) && cmpHtml.indexOf("'cmp_none'") < 0);

// ── P12 · cada botón de Escenarios dice su alcance ──────────────────────────
console.log('\nP12 · «Guardar escenario B», separado de «Guardar comparación»');
['es', 'en'].forEach(L => {
  const sb = { t: k => T[L][k], String, Math, _intccEsc: x => String(x), _wsScenarios: () => [{ scenarioId: 'A' }],
    _wsbMoney: v => String(v) };
  vm.createContext(sb); vm.runInContext(fnSrc('_wsbCardsHtml'), sb);
  const rows = ['A', 'B', 'C'].map((id, i) => ({ id, name: T[L]['wsb_' + id.toLowerCase() + '_name'], monthly: 100 * (i + 1), projected: 1000, diff: 10, byContribution: 5, byGrowth: 5 }));
  sb.__cmp = { publishable: true, rows };
  const html = vm.runInContext('_wsbCardsHtml(__cmp)', sb);
  const btn = [...html.matchAll(/<button[^>]*data-wsh-save="([A-Z])"[^>]*>([^<]*)<\/button>/g)].map(m => [m[1], m[2], m[0]]);
  const w = L === 'es' ? 'Guardar escenario' : 'Save scenario';
  ok(`P12.${L}.1 «${w} B» y «${w} C»: cada botón nombra su escenario`, btn.length === 3 && btn[1][1] === w + ' B' && btn[2][1] === w + ' C', btn.map(b => b[1]).join(' | '));
  ok(`P12.${L}.2 su nombre accesible incluye el nombre del escenario`, btn.length === 3 && btn[1][2].indexOf('aria-label="' + w + ' B · ' + rows[1].name + '"') >= 0);
  ok(`P12.${L}.3 el ya guardado sigue diciendo «${T[L].wsb_saved}»`, btn.length === 3 && btn[0][1] === T[L].wsb_saved);
  ok(`P12.${L}.4 «Guardar comparación» sigue siendo otro botón, con otro texto`, T[L].wsb2_save && T[L].wsb2_save.indexOf(w) < 0);
});

console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

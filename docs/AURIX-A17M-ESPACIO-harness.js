'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-A17M-ESPACIO-harness — Bloque 17M · lote 4 (Espacio)
// ════════════════════════════════════════════════════════════════════════════
// Ejecuta los owners REALES extraídos de app.js (diccionario incluido) con un
// DOM mínimo. Cada sección es un requisito del lote y nació en rojo:
//   P10 — con un documento, «Abrir [nombre]» y «Crear otro»; nunca «1 guardado(s)».
//   P11 — comparador sin referencia: «Elige con qué comparar tu cartera».
//   P12 — Escenarios: «Guardar escenario B», separado de «Guardar comparación».
//   E   — Mi espacio: con un documento, el dato protagonista de cada experiencia.
//   I   — Inmuebles: vacancia editable; rentabilidad sobre coste y sobre valor actual.
//   N   — las nueve: acción y casos límite de la tabla, sobre los motores reales (ya existentes).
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
  /const mseOne = it =>[\s\S]{0,800}return \[it\.docs\[0\]\.name, it\.docs\[0\]\.meta\]/.test(app)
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
// Cierre 17M (matriz de Rubén): «Guardar B, reabrir y comprobar A intacto». Guardar B no puede
// hacer desaparecer A y C de la simulación al reabrirla.
['es', 'en'].forEach(L => {
  const mk = saved => { const sb = { t: k => T[L][k], String, _WSB_MAX_SCENARIOS: 3, _wsScenarios: () => saved }; vm.createContext(sb); vm.runInContext(fnSrc('_wsbScenarios'), sb); return vm.runInContext('_wsbScenarios()', sb); };
  let r = mk([{ scenarioId: 'B', name: T[L].wsb_b_name, monthly: 650 }]);
  ok(`P12.${L}.5 con B guardado, al reabrir siguen A, B y C en su orden`, r.map(x => x.id).join() === 'A,B,C', JSON.stringify(r.map(x => x.id)));
  ok(`P12.${L}.6 A sigue intacto (sin guardar, su aportación de arranque) y B es el guardado`, r[0].monthly === 200 && !r[0].saved && r[1].saved === true && r[1].monthly === 650, JSON.stringify(r));
  r = mk([]);
  ok(`P12.${L}.7 sin nada guardado, los tres de arranque`, r.map(x => x.id).join() === 'A,B,C' && r.every(x => !x.saved));
  r = mk([{ scenarioId: 'A', monthly: 1 }, { scenarioId: 'B', monthly: 2 }, { scenarioId: 'C', monthly: 3 }, { scenarioId: 'D', monthly: 4 }]);
  ok(`P12.${L}.8 nunca más de tres, y los guardados primero`, r.length === 3 && r.every(x => x.saved), JSON.stringify(r.map(x => x.id)));
});

// ── E · el dato protagonista de cada experiencia en Mi espacio ─────────────
console.log('\nE · Mi espacio: con un documento, la cifra que decide (tabla de 01-Producto)');
function eSandbox(L, docs, opts) {
  opts = opts || {};
  const sb = { lang: L, t: k => T[L][k], String, Number, Math, Date, Object, Array, JSON, isFinite,
    Intl, _aurixPrivOn: () => !!opts.priv,
    _ws4Projects: () => docs.filter(d => d.kind !== 'goal'),
    _wsgGoals: () => docs.filter(d => d.kind === 'goal'),
    _wsDocCurrencyOf: () => 'EUR', _wsCcyCode: c => c || null,
    _wsMoneyIn: v => (Math.round(Number(v) * 100) / 100).toFixed(2) + ' €',
    _wsPlanMoney: v => Math.round(Number(v)) + ' €',
    _wsNum: v => Number(String(v).replace(',', '.')) || 0,
    calculateMonthlyBudget: (inp) => Object.assign({ month: '2027-01', incomeEstimated: false, saved: 0 }, inp.__r),
    calculateRealEstatePortfolio: p => p.__r, calculateTradeJournal: () => ({ totalsPublishable: false, closedCount: 0 }),
    calculateGoalProgress: g => g.__r,
    _wsRecvTodayIso: () => '2027-01-10',
    _ws4Real: () => opts.real || { wealth: 0, hasReal: false },
  };
  vm.createContext(sb);
  vm.runInContext('const _WSRECV_EPS = 0.005;', sb);
  ['_wsPlanMetrics', 'calculateReceivables', '_wsRecvPayments', '_wsRecvStatus', '_wsRecvParseDate', '_wsMseKpi', '_wsMseKpiOf']
    .forEach(n => { const src = fnSrc(n); if (src) vm.runInContext(src, sb); });
  sb.__docs = docs.map(d => ({ id: d.id, name: d.name, kind: d.kind === 'goal' ? 'goal' : 'workspace' }));
  return typeof sb._wsMseKpi === 'function' ? vm.runInContext('_wsMseKpi(__docs)', sb) : null;
}
['es', 'en'].forEach(L => {
  const es = L === 'es';
  let k = eSandbox(L, [{ id: 'b', type: 'monthly_budget', inputs: { __r: { income: 2000, expenses: 1500 } } }]);
  ok(`E.${L}.1 Presupuesto: disponible con mes y moneda`, k && /500\.00 €/.test(k.v) && k.k === T[L].wspl_m_avail && (es ? /ene/i : /jan/i).test(k.sub) && /2027/.test(k.sub), JSON.stringify(k));
  k = eSandbox(L, [{ id: 'b', type: 'monthly_budget', inputs: { __r: { income: 0, expenses: 300 } } }]);
  ok(`E.${L}.2 Presupuesto con ingresos cero: déficit, no un disponible`, k && k.tone === 'neg' && /−300/.test(k.v), JSON.stringify(k));
  const items = [
    { units: 1, unitPrice: 1000, dueDate: '2027-01-05', payments: [{ id: 'p', amount: 400, date: '2027-01-02' }] },
    { units: 1, unitPrice: 500, dueDate: '2027-02-15' }, { units: 1, unitPrice: 200, dueDate: '2027-01-20' }];
  k = eSandbox(L, [{ id: 'r', type: 'receivables_app', inputs: { items } }]);
  ok(`E.${L}.3 Cobros: lo vencido, y el próximo cobro con fecha inequívoca (día, mes y año)`, k && k.tone === 'warn' && k.k === T[L].wsmse_k_overdue && /600\.00/.test(k.v) && /20/.test(k.sub) && /2027/.test(k.sub) && !/15/.test(k.sub) && /1300\.00/.test(k.aria), JSON.stringify(k));
  k = eSandbox(L, [{ id: 'r', type: 'receivables_app', inputs: { items: items.slice(1) } }]);
  ok(`E.${L}.4 Cobros sin vencidos: destaca el próximo cobro (importe y fecha), el total pendiente en el nombre accesible`, k && k.k === T[L].wsmse_k_next && /^200\.00/.test(k.v) && /20/.test(k.sub) && /2027/.test(k.sub) && /700\.00/.test(k.aria), JSON.stringify(k));
  k = eSandbox(L, [{ id: 'r', type: 'receivables_app', inputs: { items: [{ units: 1, unitPrice: 500, dueDate: '2027-01-20' }, { units: 1, unitPrice: 300, dueDate: '2027-01-20' }, { units: 1, unitPrice: 900, dueDate: '2027-03-01' }] } }]);
  ok(`E.${L}.4b Cobros: dos que vencen el MISMO día se suman (800) y se dice cuántos`, k && k.k === T[L].wsmse_k_next && /^800\.00/.test(k.v) && /2/.test(k.sub) && /20/.test(k.sub), JSON.stringify(k));
  k = eSandbox(L, [{ id: 'g', kind: 'goal', mode: 'manual', __r: { state: 'no-date', pct: 45, months: 14 } }]);
  ok(`E.${L}.5 Objetivos: progreso y meses al ritmo actual`, k && k.v === '45 %' && k.k === T[L].wsmse_k_goal && /14/.test(k.sub), JSON.stringify(k));
  k = eSandbox(L, [{ id: 'g', kind: 'goal', mode: 'manual', __r: { state: 'reached', pct: 100, months: 0 } }]);
  ok(`E.${L}.6 Objetivos: meta alcanzada`, k && k.v === '100 %' && k.k === T[L].wsmse_k_goal_done, JSON.stringify(k));
  k = eSandbox(L, [{ id: 'g', kind: 'goal', mode: 'manual', __r: { state: 'no-solution', pct: 10, months: null } }]);
  ok(`E.${L}.7 Objetivos con ahorro cero: sin plazo inventado`, k && k.v === '10 %' && k.sub === T[L].wsmse_s_goal_nopace && !/\d/.test(k.sub), JSON.stringify(k));
  k = eSandbox(L, [{ id: 'g', kind: 'goal', mode: 'sync', __r: { state: 'no-date', pct: 45, months: 14 } }], { priv: true });
  ok(`E.${L}.8 Objetivo ligado al patrimonio con cantidades ocultas: ninguna cifra`, k === null, JSON.stringify(k));
  k = eSandbox(L, [{ id: 'e', type: 'real_estate_portfolio', inputs: { properties: { __r: { count: 1, valueTotal: 200000, equityTotal: 200000, cashflowMonthly: 350 } } } }]);
  ok(`E.${L}.9 Inmuebles: flujo neto mensual primero`, k && k.k === T[L].wsmse_k_cashflow && /350/.test(k.v) && k.sub === T[L].wsmse_s_monthly, JSON.stringify(k));
  { const props = [{ id: 'p1', name: 'Piso centro', vacancyRate: 5 }]; props.__r = { count: 1, valueTotal: 200000, equityTotal: 200000, cashflowMonthly: 310 };
    k = eSandbox(L, [{ id: 'e', type: 'real_estate_portfolio', inputs: { properties: props } }]);
    ok(`E.${L}.9b Inmuebles: el inmueble y la vacancia aplicada en el contexto`, k && /310/.test(k.v) && /Piso centro/.test(k.sub) && new RegExp(String(T[L].wsmse_s_vacancy).replace('{p}', '5').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(k.sub), JSON.stringify(k)); }
  k = eSandbox(L, [{ id: 'c', type: 'compound_growth', results: { final: 15000, contributed: 10000, interest: 5000, years: 20 } }]);
  ok(`E.${L}.10 Interés compuesto: capital final y horizonte visible; aportado y crecimiento, al abrir`, k && k.k === T[L].wspl_m_final && /15000/.test(k.v) && k.sub === String(T[L].wsmse_s_years).replace('{n}', '20'), JSON.stringify(k));
  k = eSandbox(L, [{ id: 'c', type: 'compound_growth', results: { final: 10000, contributed: 10000, interest: 0 } }]);
  ok(`E.${L}.11 Interés compuesto con interés cero: el capital final es lo aportado`, k && /^10000 €/.test(k.v), JSON.stringify(k));
  k = eSandbox(L, [{ id: 'l', type: 'loan_simulation', results: { monthlyPayment: 812.34, totalInterest: 45000, precision: 2 } }]);
  ok(`E.${L}.12 Préstamos: cuota y frecuencia («al mes»); el coste del crédito, al abrir`, k && k.k === T[L].wspl_m_payment && /812\.34/.test(k.v) && k.sub === T[L].wsmse_s_monthly, JSON.stringify(k));
  k = eSandbox(L, [{ id: 's', type: 'scenario_compare', results: { altFinal: 90000, diff: 12000, years: 15 } }]);
  ok(`E.${L}.13 Escenarios: la diferencia B − A con signo explícito y el horizonte común`, k && k.k === T[L].wsb2_diff_short && /^\+12000/.test(k.v) && k.sub === String(T[L].wsmse_s_years).replace('{n}', '15'), JSON.stringify(k));
  k = eSandbox(L, [{ id: 's', type: 'scenario_compare', results: { altFinal: 80000, diff: -4000, years: 15 } }]);
  ok(`E.${L}.13b Escenarios con B por debajo de A: signo menos explícito`, k && /^−4000/.test(k.v), JSON.stringify(k));
  // La distribución de la tarjeta no cambia: todas las etiquetas caben en la línea de la cifra.
  const LABELS = ['wspl_m_avail', 'wsmse_k_overdue', 'wspl_m_pending', 'wsmse_k_goal', 'wsmse_k_goal_done', 'wsmse_k_cashflow', 'wspl_m_payment', 'wsb2_diff_short'];
  const longest = Math.max.apply(null, LABELS.map(x => String(T[L][x] || '').length));
  ok(`E.${L}.15 etiquetas cortas (≤ 16 caracteres) para no partir la línea de la cifra`, longest <= 16, longest);
  k = eSandbox(L, [{ id: 'b', name: 'Enero 2027', type: 'monthly_budget', inputs: { __r: { income: 2000, expenses: 1500 } } }, { id: 'b2', name: 'Febrero 2027', type: 'monthly_budget', inputs: { __r: { income: 1, expenses: 1 } } }]);
  ok(`E.${L}.14 con varios documentos: la cifra del más reciente y de cuál sale, nunca una suma`, k && k.src === 'Enero 2027' && k.n === 2 && /^500\.00/.test(k.v), JSON.stringify(k));
  k = eSandbox(L, [{ id: 'x', name: 'Vacío', type: 'monthly_budget', inputs: { __r: { income: 0, expenses: 0 } } }, { id: 'b', name: 'Enero 2027', type: 'monthly_budget', inputs: { __r: { income: 2000, expenses: 1500 } } }]);
  ok(`E.${L}.14b con varios documentos y el más reciente sin datos: ninguna cifra (no se toma la de otro ni un cero)`, k === null, JSON.stringify(k));
  // Objetivos: el plazo según la fecha
  const Y = new Date().getFullYear();
  k = eSandbox(L, [{ id: 'g', kind: 'goal', mode: 'manual', targetYear: Y - 1, __r: { state: 'no-date', pct: 40, months: 10, hasDate: false } }]);
  ok(`E.${L}.16 Objetivos con la fecha pasada: «plazo vencido»`, k && k.v === '40 %' && k.sub === T[L].wsmse_s_goal_overdue, JSON.stringify(k));
  k = eSandbox(L, [{ id: 'g', kind: 'goal', mode: 'manual', targetYear: Y + 3, __r: { state: 'on-track', pct: 40, months: 10, hasDate: true, horizonYears: 3 } }]);
  ok(`E.${L}.17 Objetivos con fecha: el plazo restante`, k && k.sub === String(T[L].wsmse_s_goal_due).replace('{t}', String(T[L].wsmse_s_years).replace('{n}', '3')), JSON.stringify(k));
  k = eSandbox(L, [{ id: 'g', kind: 'goal', mode: 'manual', targetYear: Y, __r: { state: 'behind', pct: 40, months: 10, hasDate: true, horizonYears: 0 } }]);
  ok(`E.${L}.18 Objetivos con la fecha este año`, k && k.sub === T[L].wsmse_s_goal_thisyear, JSON.stringify(k));
});

// ── T · objetivos táctiles del modal común de Espacio ───────────────────────
console.log('\nT · el modal común de Espacio: botones de 44 px en pantallas táctiles');
const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
ok('T.2 la línea de contexto es una sola y, con varios documentos, la cifra va en ella sin bloque nuevo (la tarjeta no crece)',
  /\.wsh-mse2-card\[data-wsmse-type="cap"\] \.wsh-mse2-meta \{ white-space: nowrap; overflow: hidden; text-overflow: ellipsis; \}/.test(css)
  && /if \(it\.cat === 'goals' \|\| it\.docs\.length !== 1\) return '';/.test(app)
  && /it\.cat === 'goals' \? k\.v : k\.k \+ ' ' \+ k\.v, k\.src, n\]/.test(app));
ok('T.1 «Cancelar» y el resto de .ws-modal-btn miden 44 px con puntero grueso',
  /@media \(pointer: coarse\) \{\s*\.ws-modal-btn \{ min-height: 44px; \}/.test(css));

// ── I · Inmuebles: vacancia editable y rentabilidad sobre coste y sobre valor ─
console.log('\nI · Inmuebles: vacancia y rentabilidad sobre coste frente a valor actual');
{
  const sb = { Math, Number, String, Object, Array, _wsNum: v => Number(String(v == null ? '' : v).replace(',', '.')) || 0 };
  vm.createContext(sb); [fnSrc('calculateRealEstatePortfolio')].forEach(x => { if (x) vm.runInContext(x, sb); });
  const one = p => { sb.__p = [p]; return vm.runInContext('calculateRealEstatePortfolio(__p).list[0]', sb); };
  const base = { buy: 150000, value: 200000, rent: 1000, expenses: 200, payment: 300, mortgage: 100000 };
  const a = one(base), b = one(Object.assign({}, base, { vacancyRate: 10 }));
  ok('I.1 sin vacancia, las mismas cifras de siempre', a.cashflowMonthly === 500 && Math.abs(a.netYield - 6.4) < 1e-9);
  ok('I.2 una vacancia del 10 % reduce la renta efectiva y el flujo neto (−100 €/mes)', b.cashflowMonthly === 400 && b.rentEffective === 900, JSON.stringify([b.cashflowMonthly, b.rentEffective]));
  ok('I.3 la rentabilidad bruta sigue sobre la renta pactada; la neta, sobre la efectiva', Math.abs(b.grossYield - 8) < 1e-9 && Math.abs(b.netYield - 5.6) < 1e-9);
  ok('I.4 rentabilidad neta sobre valor actual, separada de la de coste', Math.abs(a.netYieldValue - 4.8) < 1e-9 && Math.abs(a.netYield - 6.4) < 1e-9, a.netYieldValue);
  ok('I.5 sin valor declarado, no hay rentabilidad sobre valor (no se usa el coste como valor)', one(Object.assign({}, base, { value: '' })).netYieldValue === null);
  const c = one(Object.assign({}, base, { vacancyRate: 150 })), d0 = one(Object.assign({}, base, { vacancyRate: -5 }));
  ok('I.6 vacancia acotada a 0–100 %', c.rentEffective === 0 && d0.rentEffective === 1000);
}
['es', 'en'].forEach(L => ok(`I.7.${L} etiquetas de vacancia y de las dos rentabilidades`, !!(T[L].wsre_f_vacancy && T[L].wsre_d_net_cost && T[L].wsre_d_net_value)));
ok('I.8 el formulario ofrece la vacancia y el alta la guarda', /num\('vacancyRate', t\('wsre_f_vacancy'\)/.test(fnSrc('_wsReFormHtml') || '') && /vacancyRate: Math\.min\(100, Math\.max\(0, _wsNum\(d\.vacancyRate\)\)\)/.test(fnSrc('_wsReAdd') || ''));
ok('I.9 la ficha separa neta sobre coste y neta sobre valor actual', /wsre_d_net_cost[\s\S]{0,200}wsre_d_net_value/.test(fnSrc('_wsReDetailHtml') || ''));

// ── N · las nueve experiencias: la acción y su prueba de aceptación, sobre los motores reales ──
// Cargador bajo demanda: cada `X is not defined` carga el owner REAL de app.js y reintenta.
console.log('\nN · nueve experiencias: acciones y casos límite sobre los motores reales');
function lazy(L) {
  const sb = { lang: L, t: k => T[L][k], Math, Number, String, Object, Array, JSON, Date, Set, Map, isFinite, isNaN, parseFloat, Intl,
    console: { warn() {}, log() {} }, localStorage: { getItem: () => null, setItem() {} } };
  vm.createContext(sb);
  const konst = n => { const i = app.indexOf('\nconst ' + n + ' '); if (i < 0) return null; const j = app.indexOf(';\n', i); return app.slice(i + 1, j + 1); };
  sb.run = expr => {
    for (let k = 0; k < 60; k++) {
      try { return vm.runInContext(expr, sb); } catch (e) {
        const m = /^(\w+) is not defined/.exec(e.message); if (!m) throw e;
        const src = fnSrc(m[1]) || konst(m[1]); if (!src) throw e;
        vm.runInContext(src.replace(/^const /, 'var '), sb);
      }
    }
    throw new Error('demasiadas dependencias');
  };
  // Los que se consultan con `typeof … === 'function'` no lanzan: se cargan de entrada.
  ['_wsNum', '_wsNumOrNull'].forEach(n => vm.runInContext(fnSrc(n), sb));
  return sb;
}
{
  const X = lazy('es'), R = e => X.run(e);
  // Presupuesto
  const bud = R(`calculateMonthlyBudget({ periodKey: '2027-01', rows: [{ id: 'i', type: 'income', amount: 1000 }, { id: 'e', type: 'expense', amount: 1300 }],
    oneoffs: [{ id: 'o1', month: '2027-01', label: 'Seguro', amount: 200 }, { id: 'o2', month: '2027-02', label: 'Otro', amount: 999 }] }, '2027-01')`);
  ok('N.1 Presupuesto: saldo negativo dicho como déficit', bud.free === -500 && bud.deficit === true, JSON.stringify([bud.free, bud.deficit]));
  ok('N.2 Presupuesto: el gasto puntual del mes cuenta UNA vez y el de otro mes no', bud.expenses === 1500 && bud.items.filter(i => i.oneoff).length === 1, bud.expenses);
  const bud0 = R(`calculateMonthlyBudget({ periodKey: '2027-01', rows: [{ id: 'e', type: 'expense', amount: 300 }] }, '2027-01')`);
  ok('N.3 Presupuesto: con ingresos cero, la tasa no aplica (null), no un 0 %', bud0.saveRate === null && bud0.applicable === false);
  // Cobros
  const rc = R(`calculateReceivables([{ units: 1, unitPrice: 1000, dueDate: '2099-01-01', payments: [{ id: 'p', amount: 300, date: '2026-12-01' }] }])`);
  ok('N.4 Cobros: un cobro parcial pasa SOLO lo pagado a cobrado', rc.totalCobrado === 300 && rc.totalPendiente === 700 && rc.list[0].status === 'parcial');
  const rc2 = R(`calculateReceivables([{ units: 1, unitPrice: 1000, dueDate: '2099-01-01', payments: [] }])`);
  ok('N.5 Cobros: deshacer el cobro (quitarlo del historial) devuelve todo a pendiente', rc2.totalCobrado === 0 && rc2.totalPendiente === 1000 && rc2.list[0].status === 'pendiente');
  ok('N.5b Cobros: deshacer existe como acción del historial', !!fnSrc('_wsRecvPayDelete'));
  // Objetivos
  const g1 = R(`calculateGoalProgress({ target: 1000, current: 1200, monthly: 0, mode: 'manual' }, null)`);
  ok('N.6 Objetivos: meta alcanzada = 100 % y 0 meses', g1.state === 'reached' && g1.pct === 100 && g1.months === 0);
  const g2 = R(`calculateGoalProgress({ target: 1000, current: 100, monthly: 0, mode: 'manual' }, null)`);
  ok('N.7 Objetivos: ahorro cero y sin rentabilidad, sin plazo inventado', g2.state === 'no-solution' && g2.months === null, g2.state);
  const g3 = R(`calculateGoalProgress({ target: 1000, current: 0, monthly: 300, mode: 'manual' }, null)`);
  ok('N.8 Objetivos: 1.000 a 300/mes son 4 meses (redondeo al mes superior)', g3.months === 4, g3.months);
  // Interés compuesto
  const c0 = R(`calculateCompoundGrowth(1000, 100, 0, 10)`);
  ok('N.9 Interés compuesto: interés cero, crecimiento 0 y aportado exacto', Math.abs(c0.final - 13000) < 0.01, JSON.stringify(c0).slice(0, 120));
  const c1 = R(`calculateCompoundGrowth(1000, 100, 0.05, 10)`);
  const contributed = 1000 + 100 * 120;
  ok('N.10 Interés compuesto: aportado + crecimiento = final', c1.final > contributed, c1.final);
  // Préstamos
  const l0 = R(`calculateLoan({ principal: 12000, rate: 0, years: 1 })`);
  ok('N.11 Préstamos: tipo cero ⇒ cuota P/n y 0 de intereses', Math.abs(l0.monthlyPayment - 1000) < 1e-9 && Math.abs(l0.totalInterest) < 1e-9);
  const lA = R(`calculateLoan({ principal: 180000, rate: 3, years: 20 })`), lB = R(`calculateLoan({ principal: 180000, rate: 3, years: 30 })`);
  ok('N.12 Préstamos: dos plazos con el mismo capital — más plazo, menos cuota y más coste total', lB.monthlyPayment < lA.monthlyPayment && lB.totalInterest > lA.totalInterest);
  // Diario
  ok('N.13 Diario: filtro por activo y por tipo existe sobre el mismo resultado', !!fnSrc('_wsJrnFiltered') && /data-wsjrn-filter="q"/.test(fnSrc('_wsJrnFilterBarHtml') || ''));
}

// ── F · revisión financiera de Marketing (30-12): la tarjeta de Objetivos ─────
console.log('\nF · Objetivos: ni un 100 % sin meta alcanzada ni un 0 % de un patrimonio que no se leyó');
{
  const X = lazy('es'), R = e => X.run(e);
  const g = R(`calculateGoalProgress({ target: 10000, current: 9960, monthly: 100, mode: 'manual' }, null)`);
  ok('F.1 Motor: 9.960 de 10.000 no es la meta ni el 100 %', g.state !== 'reached' && g.pct < 100 && g.pct === 99, JSON.stringify([g.state, g.pct]));
  const g2 = R(`calculateGoalProgress({ target: 10000, current: 10000, monthly: 0, mode: 'manual' }, null)`);
  ok('F.2 Motor: con la meta justa, alcanzada y 100 %', g2.state === 'reached' && g2.pct === 100, JSON.stringify([g2.state, g2.pct]));
  const g3 = R(`calculateGoalProgress({ target: 1000, current: 456, monthly: 100, mode: 'manual' }, null)`);
  ok('F.3 Motor: lejos de la meta el redondeo sigue siendo el de siempre (45,6 → 46)', g3.pct === 46, g3.pct);
}
['es', 'en'].forEach(L => {
  let k = eSandbox(L, [{ id: 'g', kind: 'goal', mode: 'manual', __r: { state: 'no-date', pct: 99.6, months: 1 } }]);
  ok(`F.${L}.4 Tarjeta: 99,6 % se publica 99 %, nunca 100 % ni «meta alcanzada»`, k && k.v === '99 %' && k.k === T[L].wsmse_k_goal, JSON.stringify(k));
  k = eSandbox(L, [{ id: 'g', kind: 'goal', mode: 'sync', __r: { state: 'no-date', pct: 0, months: 40 } }], { real: { wealth: 0, hasReal: false } });
  ok(`F.${L}.5 Objetivo ligado al patrimonio sin patrimonio leído: «sin dato», ni un 0 % ni un plazo`, k && k.v === T[L].wsmse_v_goal_nodata && !/\d/.test(k.v + (k.sub || '')) && !k.sub, JSON.stringify(k));
  k = eSandbox(L, [{ id: 'g', kind: 'goal', mode: 'sync', __r: { state: 'no-date', pct: 30, months: 12 } }], { real: { wealth: 3000, hasReal: true } });
  ok(`F.${L}.6 Objetivo ligado al patrimonio con patrimonio leído: su progreso`, k && k.v === '30 %', JSON.stringify(k));
  k = eSandbox(L, [{ id: 'g', kind: 'goal', mode: 'manual', __r: { state: 'no-date', pct: 0, months: 10 } }]);
  ok(`F.${L}.7 Objetivo manual sin ahorrar aún: un 0 % declarado sí es un dato`, k && k.v === '0 %', JSON.stringify(k));
  ok(`F.${L}.8 «sin dato» existe en el diccionario y es corto (cabe en la línea de la tarjeta)`, typeof T[L].wsmse_v_goal_nodata === 'string' && T[L].wsmse_v_goal_nodata.length <= 24, T[L].wsmse_v_goal_nodata);
});

// ── D · Diario en Mi espacio (tabla de Rubén, 30-12), sobre el motor real ─────
console.log('\nD · Diario: neto realizado con periodo y moneda; si no, recuento y última operación');
['es', 'en'].forEach(L => {
  const X = lazy(L);
  X.journal = [];
  vm.runInContext(`var _ws4Projects = () => [{ id: 'j', type: 'trade_journal', inputs: { trades: journal } }]; var _wsgGoals = () => [];
    var _wsDocCurrencyOf = () => 'EUR'; var _aurixPrivOn = () => false; var _wsMoneyIn = (v, c) => (Math.round(v * 100) / 100).toFixed(2) + ' ' + (c || '');`, X);
  // `_wsMseKpi` se traga los errores: sus dependencias se cargan antes (el cargador sólo ve las que lanzan).
  X.run(`calculateTradeJournal([{ asset: 'A', buy: 1, sell: 2, qty: 1, fee: 0, currency: 'EUR' }])`);
  ['_wsMseKpi', '_wsMseKpiOf'].forEach(n => vm.runInContext(fnSrc(n), X));
  X.journal = [{ asset: 'ACME', buy: 10, sell: 12, qty: 10, fee: 0, currency: 'EUR', buyDate: '2026-02-01', sellDate: '2026-03-10' },
               { asset: 'BETA', buy: 20, sell: 25, qty: 4, fee: 0, currency: 'EUR', buyDate: '2026-05-01', sellDate: '2026-12-02' }];
  let k = X.run(`_wsMseKpi([{ id: 'j', kind: 'workspace', name: 'Diario' }])`);
  ok(`D.${L}.1 Diario completo: neto realizado (+40), periodo de las ventas y moneda`, k && /^\+40\.00/.test(k.v) && /2026/.test(k.sub) && / – /.test(k.sub) && /EUR$/.test(k.sub), JSON.stringify(k));
  X.journal = [{ asset: 'ACME', buy: 10, sell: '', qty: 10, fee: 0, currency: 'EUR', buyDate: '2026-11-20' }, { asset: 'BETA', buy: 20, sell: '', qty: 4, fee: 0, currency: 'USD', buyDate: '2026-12-05' }];
  k = X.run(`_wsMseKpi([{ id: 'j', kind: 'workspace', name: 'Diario' }])`);
  ok(`D.${L}.2 Diario sin cierres: recuento y fecha de la última operación, ninguna cifra de dinero`, k && k.v === '2' && /5/.test(k.sub) && /2026/.test(k.sub) && !/EUR|USD|€/.test(k.v + k.sub), JSON.stringify(k));
  X.journal = [{ asset: 'ACME', buy: 10, sell: 12, qty: 10, fee: 0, currency: 'EUR', sellDate: '2026-03-10' }, { asset: 'BETA', buy: 20, sell: 25, qty: 4, fee: 0, currency: 'USD', sellDate: '2026-04-10' }];
  k = X.run(`_wsMseKpi([{ id: 'j', kind: 'workspace', name: 'Diario' }])`);
  ok(`D.${L}.3 Diario con divisas mezcladas: no suma EUR y USD; recuento`, k && k.v === '2' && !/[+−]/.test(k.v), JSON.stringify(k));
  // Revisión financiera, pasada 2: un cierre SIN fecha hace el periodo incompleto.
  X.journal = [{ asset: 'ACME', buy: 10, sell: 20, qty: 10, fee: 0, currency: 'EUR', buyDate: '2026-02-01', sellDate: '2026-03-10' },
               { asset: 'BETA', buy: 10, sell: 60, qty: 10, fee: 0, currency: 'EUR', buyDate: '2026-04-01' }];
  k = X.run(`_wsMseKpi([{ id: 'j', kind: 'workspace', name: 'Diario' }])`);
  ok(`D.${L}.4 Diario con un cierre sin fecha: ni neto con periodo (+600 · mar 2026) ni periodo parcial; recuento y última operación`, k && k.v === '2' && !/600|100/.test(k.v + k.sub) && /2026/.test(k.sub), JSON.stringify(k));
});

console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

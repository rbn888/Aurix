'use strict';
// AURIX-REAL-ESTATE-SYNC-harness — v897 · Portfolio inmobiliario ↔ tarjeta «Inmuebles» del Panel.
// Ejecuta las funciones REALES de app.js en un sandbox: el Panel es la fuente única del
// valor, el alquiler y el nombre; nada se empareja solo; sin flujos de capital.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1) + '\n'; }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-REAL-ESTATE-SYNC — v897\n');
const FNS = ['_wsReNewDraft', '_wsReDefaults', '_wsReProps', '_wsRePanelAssets', '_wsReAssetCcy', '_wsReAssetValue', '_wsReLinked', '_wsRePanelCommit',
  '_wsRePanelWritable', '_wsRePersistLink', '_wsRePullFromPanel', '_wsRePushToPanel', '_wsReCreateInPanel', '_wsRePanelUnlinked', '_wsReLinkAsset', '_wsReAdd', '_wsReAct', '_wsReCardLinkHtml'];
const constSrc = (app.match(/\nconst _WSRE_PANEL_CCY = [^\n]+/) || [''])[0];
function box(assets, props, ccy) {
  const ctx = { Date, Math, Number, String, Object, Array, Set, JSON, console,
    assets, _wsToolInputs: { currency: ccy, properties: props }, _wsToolDirty: false, _wsReDraft: null, _wsReEditId: null, _wsReDetailId: null,
    calls: { save: 0, poc: 0, ledger: 0, state: 0 }, document: { querySelector: () => null }, window: {},
    t: k => k, _wsCcyCode: c => (c ? String(c).toUpperCase() : null), _wsDocCcy: null, _wsNum: v => Number(String(v).replace(',', '.')) || 0,
    _wsDraftMissing: () => [], _wsDraftRequired: () => {}, _wsReRerender: () => {}, _wsFocusInView: () => {}, _aurixShowToast: () => {},
    _wsConfirm: fn => fn(), _ledgerTrade: () => { ctx.calls.ledger++; },
    _wsToolStateSet: () => { ctx.calls.state++; },
    _wsReEditSnap: null, _wsToolEditId: null, ready: true, _wsToolCommit: () => { ctx.calls.commit = (ctx.calls.commit || 0) + 1; },
    _intccEsc: x => String(x), _wsCanonicalNumStr: n => String(Number(n)),
  };
  ctx._aurixPersistenceReady = () => ctx.ready;
  ctx.activeAssets = () => ctx.assets.filter(a => a.lifecycleStatus !== 'closed');
  ctx.save = () => { ctx.calls.save++; }; ctx.render = () => {}; ctx.onPortfolioChange = () => { ctx.calls.poc++; };
  vm.createContext(ctx);
  vm.runInContext(constSrc + '\nfunction _wsDocCcy() { return _wsCcyCode(_wsToolInputs && _wsToolInputs.currency); }\n' + FNS.map(fnSrc).join(''), ctx);
  return ctx;
}
const reA = (o) => Object.assign({ id: 'a1', name: 'Piso Centro', type: 'real_estate', qty: 250000, price: 1, assetCurrency: 'EUR', rent: 900, costBasis: 250000 }, o || {});

// 1 · Añadir al Panel desde la herramienta
{ const P = [{ id: 'p1', name: 'Ático', value: 300000, rent: 1200, buy: 200000, mortgage: 100000 }]; const c = box([], P, 'EUR');
  const id = c._wsReCreateInPanel(P[0]); const a = c.assets[0];
  ok('a alta en el Panel: un activo real_estate con valor, € y coste = valor', !!id && c.assets.length === 1 && a.type === 'real_estate' && a.qty === 300000 && a.price === 1 && a.costBasis === 300000 && a.assetCurrency === 'EUR' && a.rent === 1200, a);
  ok('b la hipoteca NO resta del valor del Panel', a.qty === 300000);
  ok('c queda vinculado y se guarda por el owner del Panel, sin ledger', P[0].assetId === id && c.calls.save === 1 && c.calls.poc === 1 && c.calls.ledger === 0, c.calls);
  ok('d no se duplica al repetir', c._wsReCreateInPanel(P[0]) === null && c.assets.length === 1); }
{ const P = [{ id: 'p1', name: 'Solar', value: 0 }]; const c = box([], P, 'EUR');
  ok('e sin valor declarado no nace ningún activo', c._wsReCreateInPanel(P[0]) === null && c.assets.length === 0); }
{ const P = [{ id: 'p1', name: 'Flat', value: 100000 }]; const c = box([], P, 'GBP');
  ok('f moneda que el Panel no admite (GBP): bloqueado, sin conversión', c._wsReCreateInPanel(P[0]) === null && c.assets.length === 0); }

// 2 · Conectar inmuebles que ya están en el Panel
{ const A = [reA()]; const P = []; const c = box(A, P, 'EUR');
  ok('g pendiente de conectar aparece', c._wsRePanelUnlinked().length === 1);
  ok('h traer como nuevo: toma valor, alquiler y nombre del Panel', c._wsReLinkAsset('a1', '') && P.length === 1 && P[0].assetId === 'a1' && P[0].value === 250000 && P[0].rent === 900 && P[0].name === 'Piso Centro', P);
  ok('i ya conectado: no se ofrece ni se conecta dos veces', c._wsRePanelUnlinked().length === 0 && c._wsReLinkAsset('a1', '') === false && P.length === 1);
  ok('j conectar no toca el Panel (ni save ni ledger)', c.calls.save === 0 && c.calls.ledger === 0 && A[0].qty === 250000); }
{ const A = [reA()]; const P = [{ id: 'p1', name: 'Mi piso', value: 240000, rent: 850, mortgage: 90000, buy: 180000 }]; const c = box(A, P, 'EUR');
  c._wsReLinkAsset('a1', 'p1');
  ok('k vincular con uno existente: el Panel manda y los extras se conservan', P.length === 1 && P[0].assetId === 'a1' && P[0].value === 250000 && P[0].rent === 900 && P[0].mortgage === 90000 && P[0].buy === 180000, P[0]); }
{ const A = [reA({ assetCurrency: 'USD' })]; const P = []; const c = box(A, P, 'EUR');
  ok('l en US$ con documento en €: no se conecta (no se re-etiqueta)', c._wsReLinkAsset('a1', '') === false && P.length === 0); }
{ const A = [reA({ lifecycleStatus: 'closed' })]; const c = box(A, [], 'EUR');
  ok('m un inmueble cerrado en el Panel no se ofrece', c._wsRePanelUnlinked().length === 0); }

// 3 · Los dos sentidos
{ const A = [reA()]; const P = [{ id: 'p1', name: 'Piso Centro', value: 250000, rent: 900, assetId: 'a1', mortgage: 50000 }]; const c = box(A, P, 'EUR');
  A[0].qty = 265000; A[0].rent = 950; A[0].name = 'Piso Centro (reformado)';
  c._wsRePullFromPanel();
  ok('n Panel → herramienta: valor, alquiler y nombre al pintar', P[0].value === 265000 && P[0].rent === 950 && P[0].name === 'Piso Centro (reformado)' && P[0].mortgage === 50000, P[0]);
  c._wsReEditId = 'p1'; c._wsReDraft = { name: 'Piso Centro', ptype: 'flat', value: '280000', rent: '1000', mortgage: '50000', buy: '', expenses: '', payment: '' };
  c._wsReAdd();
  ok('o herramienta → Panel: editar escribe valor, coste y alquiler en el activo', A[0].qty === 280000 && A[0].costBasis === 280000 && A[0].rent === 1000 && A[0].price === 1 && c.calls.save === 1 && c.calls.ledger === 0, A[0]);
  ok('p el vínculo sobrevive a la edición', c._wsToolInputs.properties[0].assetId === 'a1');
  c._wsReEditId = 'p1'; c._wsReDraft = { name: 'Piso Centro', ptype: 'flat', value: '', rent: '1000' };
  c._wsReAdd();
  ok('q un valor vacío no pisa el del Panel', A[0].qty === 280000 && c._wsToolInputs.properties[0].value === 280000, [A[0].qty, c._wsToolInputs.properties[0].value]); }

// 4 · Duplicar y quitar
{ const A = [reA()]; const P = [{ id: 'p1', name: 'Piso Centro', value: 250000, assetId: 'a1' }]; const c = box(A, P, 'EUR');
  c._wsReAct('dup', 'p1');
  ok('r duplicar NO duplica el vínculo', c._wsToolInputs.properties.length === 2 && !c._wsToolInputs.properties[1].assetId);
  c._wsReAct('del', 'p1');
  ok('s quitarlo de aquí sólo desvincula: el Panel queda intacto', A.length === 1 && A[0].qty === 250000 && !A[0].lifecycleStatus && c.calls.save === 0, A);
  ok('t y vuelve a ofrecerse para conectar', c._wsRePanelUnlinked().length === 1); }
{ const A = []; const P = [{ id: 'p1', name: 'Piso', value: 250000, rent: 900, assetId: 'gone' }]; const c = box(A, P, 'EUR');
  c._wsRePullFromPanel();
  ok('u si el activo ya no está en el Panel, los datos de aquí se conservan', P[0].value === 250000 && P[0].rent === 900); }

// 5 · Revisión financiera
{ const A = [reA()]; const P = [{ id: 'p1', name: 'Piso Centro', value: 250000, rent: 900, assetId: 'a1', mortgage: 50000 }]; const c = box(A, P, 'EUR');
  c._wsReAct('edit', 'p1');
  A[0].qty = 300000; A[0].costBasis = 300000;          // otro dispositivo sube el valor mientras se edita
  c._wsReDraft.mortgage = '60000';                       // el usuario sólo toca la hipoteca
  c._wsReAdd();
  ok('x editar sin tocar valor no pisa el valor llegado del Panel ni guarda', A[0].qty === 300000 && A[0].costBasis === 300000 && c.calls.save === 0, [A[0].qty, c.calls.save]);
  ok('y y la herramienta refleja el valor del Panel con la hipoteca nueva', c._wsToolInputs.properties[0].value === 300000 && c._wsToolInputs.properties[0].mortgage === 60000, c._wsToolInputs.properties[0]); }
{ const P = [{ id: 'p1', name: 'Ático', value: 300000 }]; const c = box([], P, 'EUR'); c.ready = false;
  ok('z cuenta sin cargar: no se escribe en el Panel', c._wsReCreateInPanel(P[0]) === null && c.assets.length === 0 && c.calls.save === 0);
  c.ready = true; c._wsToolEditId = 'doc1'; c._wsReAct('panel', 'p1');
  ok('aa con documento guardado, el vínculo se guarda en el mismo acto', c.assets.length === 1 && P[0].assetId && c.calls.commit === 1, c.calls); }
{ const A = [reA()]; const P = [{ id: 'p1', name: 'Piso', value: 250000 }]; const c = box(A, P, 'EUR');
  ok('bb con un inmueble del Panel sin conectar no se ofrece «Añadir al Panel»', c._wsReCardLinkHtml(P[0]) === '');
  A[0].assetCurrency = 'USD';
  ok('cc en otra moneda sí se ofrece', /data-wsre-act="panel"/.test(c._wsReCardLinkHtml(P[0]))); }
ok('dd el borrador de edición usa la forma canónica (3 decimales no se leen como miles)', /value: cn\(p\.value\)/.test(app) && /_wsCanonicalNumStr\(v\)/.test(app));

// 6 · Superficie
ok('v la herramienta pinta la franja «En tu Panel» y sincroniza al pintar', /_wsRePullFromPanel\(\);\n  const props = _wsReProps\(\);/.test(app) && /\$\{_wsRePanelStripHtml\(\)\}/.test(app));
ok('w textos en los dos idiomas', (app.match(/wsre_link_title:/g) || []).length === 2 && (app.match(/wsre_unlinked:/g) || []).length === 2);
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

'use strict';
// AURIX-XRAY-DIRECT-harness — A100-02 · 05 · I01 Radiografía directa, contra el contrato de Fiabilidad.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (d ? '  ' + d : '')); } };
const fn = (name) => { const i = app.indexOf('function ' + name + '('); if (i < 0) throw new Error('no ' + name); let d = 0;
  for (let k = app.indexOf('{', i); k < app.length; k++) { if (app[k] === '{') d++; else if (app[k] === '}' && --d === 0) return app.slice(i, k + 1); } };
console.log('AURIX-XRAY-DIRECT — Radiografía directa\n');
const ctx = {}; vm.createContext(ctx);
vm.runInContext('var _AURIX_XRAY_STALE_MS = 3 * 864e5;' + fn('_aurixXrayIsFund') + fn('_aurixXrayCompute'), ctx);
const NOW = 1e12;
const O = (over) => Object.assign({ complete: true, now: NOW, isRealEstate: a => a.type === 'real_estate', qty: a => a.qty,
  valueUSD: a => a.v, name: a => a.name, category: a => a.type, freshAt: a => (a.fresh != null ? a.fresh : NOW) }, over || {});
const X = (list, over) => { ctx.__l = list; ctx.__o = O(over); return vm.runInContext('_aurixXrayCompute(__l, __o)', ctx); };
const L = [
  { name: 'AAPL', type: 'stock', qty: 1, v: 3000, assetCurrency: 'USD' },
  { name: 'BTC', type: 'crypto', qty: 1, v: 2000, assetCurrency: 'USD' },
  { name: 'VWCE', type: 'etf', qty: 1, v: 4000, assetCurrency: 'EUR' },
  { name: 'Fondo X', type: 'fund', qty: 1, v: 1000, assetCurrency: 'EUR' },
  { name: 'Piso', type: 'real_estate', qty: 1, v: 200000, assetCurrency: 'EUR' },
];
let r = X(L);
ok('Tres capas que suman el 100 % de la cartera (sin inmuebles)', r.state === 'ok' && Math.abs(r.direct + r.knownIndirect + r.unknownIndirect - 100) < 1e-9, JSON.stringify(r));
ok('Los fondos y ETF son caja cerrada: capa «sin analizar» (50 %), nunca reparten sector, país ni empresa', Math.abs(r.unknownIndirect - 50) < 1e-9 && r.funds.length === 2 && r.funds.every(f => Object.keys(f).sort().join() === 'name,pct'));
ok('Indirecta conocida = 0 sin fichero (fail-closed)', r.knownIndirect === 0);
ok('El inmueble no entra en el denominador', Math.abs(r.total - 10000) < 1e-9);
ok('Mayor posición como hecho, y si es un fondo se marca', r.topPos.name === 'VWCE' && Math.abs(r.topPos.pct - 40) < 1e-9 && r.topPos.fund === true);
ok('Mayor categoría', r.topCat.cat === 'etf' && Math.abs(r.topCat.pct - 40) < 1e-9);
ok('Divisa de COTIZACIÓN (EUR 50 % · USD 50 %), no la de los subyacentes', r.ccy.length === 2 && r.ccy.every(c => Math.abs(c.pct - 50) < 1e-9));
r = X(L, { complete: false, valueUSD: a => (a.name === 'BTC' ? NaN : a.v) });
ok('Valoración incompleta: sin cifras; se dice cuántas posiciones tienen precio (3 de 4)', r.state === 'coverage_limited' && r.priced === 3 && r.count === 4 && r.direct === 0, JSON.stringify(r));
r = X(L, { freshAt: a => (a.name === 'AAPL' ? NOW - 4 * 864e5 : NOW) });
ok('Precio de más de 3 días: se avisa', r.stale.length === 1 && r.stale[0] === 'AAPL');
r = X([]);
ok('Sin posiciones: nada', r.state === 'none');
r = X([{ name: 'AAPL', type: 'stock', qty: 1, v: 6000, assetCurrency: 'USD' }, { name: 'Plan de pensiones', type: 'other', qty: 1, v: 4000, assetCurrency: 'EUR' }]);
ok('[Fiabilidad] «Otros» (plan de pensiones…) es caja cerrada: nunca suma a «Directa»', Math.abs(r.direct - 60) < 1e-9 && Math.abs(r.unknownIndirect - 40) < 1e-9 && r.funds.some(f => f.name === 'Plan de pensiones'), JSON.stringify(r));
r = X([{ name: 'AAPL', type: 'stock', qty: 1, v: 6000, assetCurrency: 'USD', fresh: NaN }, { name: 'EUR', type: 'cash', qty: 1, v: 4000, assetCurrency: 'EUR', fresh: NaN }]);
ok('[Fiabilidad] Sin fecha de precio se avisa (desconocido no es fresco); la liquidez no', r.undated.length === 1 && r.undated[0] === 'AAPL' && r.stale.length === 0, JSON.stringify(r));
const src = fn('_aurixXrayHtml');
ok('Free y Premium: las mismas cifras; Premium sólo añade el detalle de los fondos', /const premium = \(typeof hasFeature === 'function'\) && hasFeature\('intelligence\.full'\)/.test(src) && /premium && x\.funds\.length/.test(src) && (src.match(/premium/g) || []).length === 2);
ok('No hay un segundo umbral de concentración (sin juicios ni porcentajes fijos)', !/_aurixTopConcentrated|>= ?25|concentr/i.test(fn('_aurixXrayCompute') + src));
ok('Denominador y valoración del Hero (completitud, cantidad usable, sin inmuebles)', /_aurixAssessValuationCompleteness/.test(fn('_aurixXrayData')) && /_aurixUsableQuantity/.test(fn('_aurixXrayData')) && /isInvestableAsset/.test(fn('_aurixXrayData')));
ok('Marcado: contenedor en la ventana de composición y pintado con ella', /id="compositionXray"/.test(html) && /getElementById\('compositionXray'\); if \(xrEl\) xrEl\.innerHTML = _aurixXrayHtml\(\)/.test(app));
ok('Textos ES/EN sin «X-Ray», sin recomendar', (() => { const k = app.match(/\bxr_[a-z_]+:\s+[^\n]+/g) || []; return k.length === 28 && !k.some(x => /x-?ray|deberías|recomend|compra|vende|should|buy|sell/i.test(x)); })(), String((app.match(/\bxr_[a-z_]+:\s+[^\n]+/g) || []).length));
console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

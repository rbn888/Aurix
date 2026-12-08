'use strict';
// AURIX-HISTORY-RECONSTRUCTION-harness — v901 · fase 3b. Historia reconstruida con las fechas de compra,
// SÓLO de dibujo y SÓLO si se cumplen las seis condiciones de la revisión financiera previa.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); if (i < 0) throw new Error(n); return braceSlice(app, i + 1) + '\n'; }
function afnSrc(n) { const i = app.search(new RegExp('\\nasync function ' + n + '\\(')); if (i < 0) throw new Error(n); return braceSlice(app, i + 1) + '\n'; }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-HISTORY-RECONSTRUCTION — v901\n');
const consts = ['_AURIX_RECON_TOL', '_AURIX_RECON_MAX_GAP_DAYS', '_AURIX_RECON_MAX_SPAN_DAYS'].map(c => app.match(new RegExp('\\nconst ' + c + ' = [^;]+;'))[0]).join('\n');
const ctx = { Date, Math, Number, String, JSON, baseCurrency: 'EUR' };
vm.createContext(ctx);
vm.runInContext(consts + '\n' + ['_aurixRecYmd', '_aurixValidExecDate', '_aurixReconDay', '_aurixReconDayMs', '_aurixReconEligibility', '_aurixReconCloseOn', '_aurixReconBuildSeries'].map(fnSrc).join(''), ctx);
const DAY = 864e5, NOW = Date.now();
const day = (ms) => ctx._aurixReconDay(ms);
const firstReal = NOW - 2 * DAY;                     // la serie real empezó hace 2 días
const bought = day(NOW - 20 * DAY), boughtEth = day(NOW - 10 * DAY);
const btc = { id: 'b', type: 'crypto', coinId: 'bitcoin', qty: 0.5, assetCurrency: 'USD', transactions: [{ type: 'buy', qty: 0.5, price: 1, ts: firstReal - 3600e3, execDate: bought }] };
const eth = { id: 'e', type: 'crypto', coinId: 'ethereum', qty: 2, assetCurrency: 'USD', transactions: [{ type: 'buy', qty: 2, price: 1, ts: firstReal - 3600e3, execDate: boughtEth }] };
const E = (list) => ctx._aurixReconEligibility(firstReal, list);
ok('a cartera fechada al darla de alta: se puede reconstruir', E([btc, eth]).ok === true && E([btc, eth]).earliestDay === bought);
ok('b una operación sin fecha bloquea (sin dato nunca es 0)', E([btc, Object.assign({}, eth, { transactions: [{ type: 'buy', qty: 2, ts: firstReal - 1 }] })]).reason === 'undated_transaction');
ok('c una operación fechada pero registrada DESPUÉS del primer punto real bloquea', E([Object.assign({}, btc, { transactions: [{ type: 'buy', qty: 0.5, ts: firstReal + 1, execDate: bought }] })]).reason === 'dated_after_first_point');
ok('d liquidez con saldo (pasado desconocido) bloquea', E([btc, { id: 'c', type: 'cash', qty: 100 }]).reason === 'cash_undated');
ok('e el inmueble queda fuera del perímetro, no bloquea', E([btc, { id: 'r', type: 'real_estate', qty: 200000 }]).ok === true);
ok('f oro u otros sin fuente fiable: bloquea', E([btc, { id: 'g', type: 'metal', qty: 1, transactions: [{ type: 'buy', qty: 1, ts: firstReal - 1, execDate: bought }] }]).reason === 'unsupported_asset');
ok('g cantidad que no casa con las operaciones: bloquea', E([Object.assign({}, btc, { qty: 0.7 })]).reason === 'qty_mismatch');
ok('h más de un año atrás (sin cierres diarios): bloquea', E([Object.assign({}, btc, { transactions: [{ type: 'buy', qty: 0.5, ts: firstReal - 1, execDate: day(NOW - 400 * DAY) }] })]).reason === 'span_too_long');
// Cierres: BTC 40.000 $ fijo, ETH 2.000 $; EURUSD 1,25 ⇒ 0,5·40000/1,25 = 16.000 €; con ETH +3.200 €
const mk = (v) => { const m = {}; for (let t = NOW - 30 * DAY; t <= NOW; t += DAY) m[day(t)] = v; return m; };
const el = E([btc, eth]);
const S = ctx._aurixReconBuildSeries(el, { b: mk(40000), e: mk(2000) }, mk(1.25), firstReal, 19200);
ok('i serie diaria desde la primera compra hasta el día anterior al primer punto real', S.ok && S.points.length === 18 && S.points.every(p => p.reconstructed === true), S.reason);
ok('j cada día = cantidad × cierre × tipo DEL DÍA (BTC sólo: 16.000 €)', S.points[0].value === 16000, S.points[0]);
ok('k ETH entra el día de SU compra (19.200 €)', S.points[S.points.length - 1].value === 19200 && S.points.some(p => p.value === 16000));
ok('l nunca pasa del primer punto real', S.points.every(p => p.ts < firstReal));
ok('m la unión no casa (>6 %): no se dibuja nada', ctx._aurixReconBuildSeries(el, { b: mk(40000), e: mk(2000) }, mk(1.25), firstReal, 25000).reason === 'join_mismatch');
const gap = mk(40000); for (let i = 12; i < 18; i++) delete gap[day(NOW - i * DAY)];
ok('n hueco de precios de más de 4 días: no se dibuja nada', ctx._aurixReconBuildSeries(el, { b: gap, e: mk(2000) }, mk(1.25), firstReal, 19200).reason === 'price_gap');
const wk = mk(40000); delete wk[day(NOW - 15 * DAY)]; delete wk[day(NOW - 14 * DAY)];
ok('o fin de semana (2 días sin cierre): se usa el último cierre', ctx._aurixReconBuildSeries(el, { b: wk, e: mk(2000) }, mk(1.25), firstReal, 19200).ok === true);
ok('p sin tipo EUR/USD del día: no se dibuja (nunca el ancla fija)', ctx._aurixReconBuildSeries(el, { b: mk(40000), e: mk(2000) }, null, firstReal, 19200).reason === 'price_gap');
// Superficie
const desk = fnSrc('_wscPaintEmergency'), mob = fnSrc('renderAurixMobileLiteChart');
ok('q escritorio: se antepone DESPUÉS de publicar el frame y guardar el LKG', desk.indexOf('_aurixReconForRange(emg.range, emg.points, emg)') > desk.indexOf('_aurixChartLkgSave') && desk.indexOf('_aurixReconForRange') > desk.indexOf('_aurixEmergencyPaintBadgeNode(changeEl, emg, surface)'));
ok('r móvil: igual, tras el LKG', mob.indexOf('_aurixReconForRange(r, emg.points, emg)') > mob.indexOf('_aurixChartLkgSave'));
ok('s no se toca el objeto publicado (copia nueva)', /emg = Object\.assign\(\{\}, emg, \{ points: _rcn\.concat\(emg\.points\) \}\)/.test(desk) && /emg = Object\.assign\(\{\}, emg, \{ points: _rcnM\.concat\(emg\.points\) \}\)/.test(mob));
const fr = fnSrc('_aurixReconForRange');
ok('t 24H nunca se reconstruye y un rango ya cubierto por datos reales tampoco', /r === '24h'/.test(fr) && /first\.ts <= now - span \+ 864e5/.test(fr));
ok('u la unión se marca: «Reconstruido con tus fechas de compra»', /chartReconLabel: 'Reconstruido con tus fechas de compra'/.test(app) && /chartReconLabel: 'Rebuilt from your purchase dates'/.test(app) && /wsc-recon-join/.test(fnSrc('_aurixReconJoinHtml')));
ok('v nada reconstruido llega a Inteligencia ni al almacén de fotos', !/_aurixReconCache|_aurixReconForRange/.test(fnSrc('_aurixInvestablePerformance') + fnSrc('save')));
// Revisión financiera (2ª pasada)
ok('w una posición CERRADA con su venta sin fecha bloquea (no se borra su pasado)', E([btc, Object.assign({}, eth, { qty: 0, lifecycleStatus: 'closed', transactions: eth.transactions.concat([{ type: 'sell', qty: 2, ts: firstReal + 5 }]) })]).reason === 'undated_transaction');
ok('x liquidez a 0 pero con movimientos: bloquea', E([btc, { id: 'c', type: 'cash', qty: 0, transactions: [{ type: 'buy', qty: 100, ts: 1 }] }]).reason === 'cash_undated');
ok('y por defecto se miran TODAS las posiciones (no sólo las activas)', /typeof assets !== 'undefined' && Array\.isArray\(assets\)\) \? assets/.test(fnSrc('_aurixReconEligibility')));
ok('z nunca sobre un LKG, con fuentes pendientes o con el inicio real recortado', /emg\._aurixLkgRestored\) return null/.test(fr) && /_aurixChartPublicationSourcesPending\(\)\.pending\) return null/.test(fr) && /realPoints\[0\]\.ts > emg\.firstTs\) return null/.test(fr));
ok('aa el tooltip y el inspector móvil dicen «Valor reconstruido» antes de la unión', /chartTipRecon: 'Valor reconstruido'/.test(app) && /_aurixReconTipLabel\('desktop', tts\)/.test(app) && /_aurixReconTipLabel\('desktop', res\.pointTs\)/.test(app) && /mob-tip-recon/.test(app));
ok('bb al llegar la reconstrucción se repinta también el móvil', /scheduleAurixMobileLite\(typeof activeRange/.test(fr));
ok('cc día de cada cierre: CoinGecko 00:00 UTC = día anterior; Yahoo con +3 h (divisas a las 23:00 UTC)', /_aurixReconDay\(x\[0\] - 1\)/.test(afnSrc('_aurixReconFetchCloses')) && /_aurixReconDay\(x\.time \+ 3 \* 3600e3\)/.test(afnSrc('_aurixReconFetchCloses')));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

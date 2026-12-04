'use strict';
// AURIX-PRIVACY-MODE-harness — v880
// CONTRATO: el ojo junto a «Patrimonio» oculta las CANTIDADES (cifra con signo, separadores y sufijo compacto)
// con una máscara de longitud fija y conserva el símbolo de la moneda; los % no se tocan; apagado, los
// formateadores devuelven exactamente lo mismo que antes. Precios de mercado y de suscripción, fuera.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const cx = { window: {}, Intl, Number, Math, String, RegExp, lang: 'es', baseCurrency: 'EUR' };
vm.createContext(cx);
vm.runInContext("const _AURIX_PRIV_MASK = '•••••';" + fnSrc('_aurixPrivOn') + fnSrc('_aurixPrivMask') + fnSrc('formatCurrency') + fnSrc('_aurixCompactNum') + fnSrc('formatShort'), cx);
const wrapSrc = braceSlice(app, app.indexOf('(function _aurixPrivWrapFormatters() {'));
console.log('AURIX-PRIVACY-MODE\n');
const plain = vm.runInContext('formatCurrency(1982400, "EUR")', cx);
cx.window.__aurixPrivate = false;
ok('1 · apagado: la máscara no cambia nada', vm.runInContext('_aurixPrivMask(formatCurrency(1982400, "EUR"))', cx) === plain);
cx.window.__aurixPrivate = true;
const M = s => vm.runInContext('_aurixPrivMask(' + JSON.stringify(s) + ')', cx);
ok('2 · es/EUR: «1.982.400,00 €» → «••••• €»', M(plain) === '••••• €', M(plain));
ok('3 · en/USD: «$186,055.38» → «$•••••»', M('$186,055.38') === '$•••••', M('$186,055.38'));
ok('4 · compacta y con signo: «−17,7 mil €» → «••••• €»', M('−17,7 mil €') === '••••• €', M('−17,7 mil €'));
ok('5 · longitud fija: 12 € y 1.234.567 € dan lo mismo', M('12,00 €') === M('1.234.567,00 €'));
ok('6 · el % no pasa por la máscara (lo pinta otro formateador)', !/_aurixPrivMask/.test(fnSrc('_dshFmtPct')));
const wrapped = ['formatCurrency', 'formatShort', 'formatChartAxis', 'formatChartTooltip', 'formatQty', '_dshFmtMoney0', '_dshFmtMoney2', '_dshMoneyCompact', '_wsJrnMoney', '_wsMoneyIn', '_wsPlanMoney', '_wscFmtAxisVal', '_wscFmtAxisValStep'];
ok('7 · cubre los formateadores de cantidades (Panel, gráfico, fichas, Espacio, planes)', wrapped.every(n => new RegExp('\\b' + n + ' += wrap\\(' + n + '\\);').test(wrapSrc)));
ok('8 · NO enmascara precios de mercado ni de suscripción', !/fmtMktPrice|_aurixBillingMoney/.test(wrapSrc));
ok('9 · el ojo está junto a «Patrimonio», accesible y con su estado', /<span data-i18n="totalValue">Patrimonio<\/span>[\s\S]{0,200}data-aurix-priv-toggle aria-pressed="false"/.test(idx));
ok('10 · textos en es y en', /privHide:\s*'Ocultar cantidades'/.test(app) && /privHide:\s*'Hide amounts'/.test(app) && /privShow:\s*'Mostrar cantidades'/.test(app) && /privShow:\s*'Show amounts'/.test(app));
ok('11 · preferencia de este dispositivo y repintado sin tocar datos', /localStorage\.setItem\(_AURIX_PRIV_KEY/.test(app) && /function _aurixPrivRepaint\(\)/.test(app) && !/saveAssets|saveCategoryHistory|saveHistory|_aurixPersist|syncRemote/.test(fnSrc('_aurixPrivRepaint')));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);

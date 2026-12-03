'use strict';
// AURIX-NUMBER-FORMAT-LOCALE-harness — v876 · P0-08 (D-06): abreviados y porcentajes con el convenio
// de cada idioma. Español: «17,7 mil €», «135,6 mil», «+0,06 %», «−1,87 %». Inglés: «$17.7K», «137.2K», «+0.06%».
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('function ' + n + '\\(')); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-NUMBER-FORMAT-LOCALE — v876 · P0-08\n');
function world(lang, ccy) {
  const ctx = { lang, baseCurrency: ccy, Intl, Math, Number, String, isFinite };
  vm.createContext(ctx);
  vm.runInContext(['_aurixCompactNum', 'formatCurrency', 'formatBase', 'formatShort', '_aurixPctDigits', '_dshFmtPct', '_wscFmtAxisVal', '_dshCurParts', '_dshMoneyCompact'].map(fnSrc).join('\n'), ctx);
  return ctx;
}
const es = world('es', 'EUR'), en = world('en', 'USD'), esu = world('es', 'USD');
ok('es: abreviado del donut «17,7 mil €»', es.formatShort(17729.63) === '17,7 mil €', es.formatShort(17729.63));
ok('es: «1,35 M €»', es.formatShort(1350000) === '1,35 M €', es.formatShort(1350000));
ok('es con USD: «17,7 mil $» (cabe en el donut)', esu.formatShort(17700) === '17,7\u00a0mil\u00a0$', esu.formatShort(17700));
ok('es: desde 100 mil sin decimal «136 mil €» (cabe en el donut)', es.formatShort(135600) === '136\u00a0mil\u00a0€', es.formatShort(135600));
ok('es: por debajo de mil, el importe entero', es.formatShort(950) === es.formatBase(950));
ok('en: sin cambios «$17.7K» / «$1.35M»', en.formatShort(17700) === '$17.7K' && en.formatShort(1350000) === '$1.35M', [en.formatShort(17700), en.formatShort(1350000)]);
// v876 · P2-02 — el eje sigue en forma compacta («135,6 mil» no cabe en el margen móvil), pero
// en español con coma decimal: mismo número de caracteres, ninguna medida cambia.
ok('eje: en «137.2K» y es «137,2K» (misma anchura); «20K» igual en los dos', en._wscFmtAxisVal(137200) === '137.2K' && es._wscFmtAxisVal(20000) === '20K' && es._wscFmtAxisVal(137200) === '137,2K', [en._wscFmtAxisVal(137200), es._wscFmtAxisVal(137200)]);
ok('es: «+0,06 %» y «−1,87 %» (espacio fino, signo −)', es._dshFmtPct(0.06).text === '+0,06 %' && es._dshFmtPct(-1.87).text === '−1,87 %', [es._dshFmtPct(0.06).text, es._dshFmtPct(-1.87).text]);
ok('en: «+0.06%» y «−1.87%»', en._dshFmtPct(0.06).text === '+0.06%' && en._dshFmtPct(-1.87).text === '−1.87%', [en._dshFmtPct(0.06).text, en._dshFmtPct(-1.87).text]);
ok('es: compacto del bloque de contribución «444,5 mil US$»', esu._dshMoneyCompact(444500) === '444,5 mil US$', esu._dshMoneyCompact(444500));
{ const e2 = { lang: 'es', Intl, String }, n2 = { lang: 'en', Intl, String }; vm.createContext(e2); vm.createContext(n2);
  vm.runInContext(fnSrc('_wsbFmtPctInt'), e2); vm.runInContext(fnSrc('_wsbFmtPctInt'), n2);
  ok('Escenarios: % grande agrupado («1.250 %» / «1,250%»)', e2._wsbFmtPctInt(1250) === '1.250\u202f%' && n2._wsbFmtPctInt(1250) === '1,250%', [e2._wsbFmtPctInt(1250), n2._wsbFmtPctInt(1250)]);
  ok('Escenarios: el impacto usa ese formateador', /_wsbFmtPctInt\(Math\.abs\(spreadPct\)\)/.test(app)); }
{ const e3 = { lang: 'es', Intl, Number, isFinite }, n3 = { lang: 'en', Intl, Number, isFinite }; vm.createContext(e3); vm.createContext(n3);
  [e3, n3].forEach(c => vm.runInContext(fnSrc('_aurixPctDigits') + fnSrc('_aurixPct1'), c));
  ok('pesos del donut y tarjetas: «38,5 %» / «38.5%»', e3._aurixPct1(38.5) === '38,5\u202f%' && n3._aurixPct1(38.5) === '38.5%', [e3._aurixPct1(38.5), n3._aurixPct1(38.5)]);
  ok('ningún peso visible con toFixed(1) + «%» suelto', !/legend-percent">\$\{pct\.toFixed\(1\)\}%|acl-pct">' \+ e\.pct\.toFixed\(1\)|catWeightLabel'\)\} · \$\{dist\.pct\.toFixed\(1\)\}%/.test(app)); }
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

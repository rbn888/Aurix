'use strict';
// AURIX-FX-WHEN-harness — v876 · P1-13: el tipo EUR/USD dice cuándo es sin ambigüedad y cuánto hace.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-FX-WHEN — v876 · P1-13\n');
const at = new Date(2026, 11, 3, 11, 15).getTime();
const T = { es: { fxAgeNow: 'ahora mismo', fxAgeMin: m => `hace ${m} min`, fxAgeH: h => `hace ${h} h`, fxAgeD: d => `hace ${d} ${d === 1 ? 'día' : 'días'}` },
            en: { fxAgeNow: 'just now', fxAgeMin: m => `${m} min ago`, fxAgeH: h => `${h} h ago`, fxAgeD: d => `${d} ${d === 1 ? 'day' : 'days'} ago` } };
function W(lang, now) { const c = { lang, Number, Math, Date, isFinite, t: k => T[lang][k], _aurixNow: () => now }; vm.createContext(c); vm.runInContext(fnSrc('_aurixFxWhen'), c); return c._aurixFxWhen(at); }
const es = W('es', at + 12 * 60000), en = W('en', at + 12 * 60000);
ok('a es: «3 dic, 11:15 · hace 12 min» (mes con nombre, sin año ambiguo)', /^3 dic,? 11:15 · hace 12 min$/.test(es), es);
ok('b en: mes con nombre y «12 min ago» (no «03/12/2026»)', /^Dec 3,? 11:15 AM · 12 min ago$/.test(en), en);
ok('c horas y días', / · hace 3 h$/.test(W('es', at + 3 * 3600e3)) && / · hace 2 días$/.test(W('es', at + 2 * 864e5)));
ok('d las dos pinturas (Ajustes y nota) usan el mismo formateador', (app.match(/const d = \(typeof _aurixFxWhen === 'function'\) \? _aurixFxWhen\(st\.at\) : '';/g) || []).length === 2);
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

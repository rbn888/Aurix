'use strict';
// AURIX-A16B-NOTE-harness — Intervención 16B · un solo aviso tras añadir, condicionado al estado REAL.
// Decisión pura (_aurixA16Kind) caso a caso + contrato de fuente: textos literales, ninguna cifra de cambio desde
// la última visita, ninguna ventaja Premium, el reparto se anota sólo al verse y nunca dos confirmaciones a la vez.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
console.log('AURIX-A16B-NOTE\n');
const cx = {}; vm.createContext(cx); vm.runInContext(fnSrc('_aurixA16Kind'), cx);
const K = s => vm.runInContext('_aurixA16Kind(' + JSON.stringify(s) + ')', cx);
const base = { n: 0, valued: 0, complete: 0, added: false, visits: 1, fintel: false, busy: false };
ok('0 posiciones ⇒ ningún aviso', K(base) === null);
ok('1 posición recién añadida sin precio previo ⇒ «one»', K({ ...base, n: 1, valued: 1, complete: 0, added: true }) === 'one');
ok('1 posición con precios completos ⇒ nada que añadir', K({ ...base, n: 1, valued: 1, complete: 1, added: true }) === null);
ok('3 valoradas recién añadidas ⇒ «many»', K({ ...base, n: 3, valued: 3, complete: 3, added: true }) === 'many');
ok('3 con una sin valorar ⇒ no se presume el reparto', K({ ...base, n: 3, valued: 2, complete: 2, added: true }) === null);
ok('3 valoradas con «Tu primer análisis» pendiente o ya visto ⇒ calla (un único aviso)', K({ ...base, n: 3, valued: 3, complete: 3, added: true, fintel: true }) === null);
ok('otro aviso del Panel abierto (aportaciones, informe) o una categoría abierta ⇒ calla', K({ ...base, n: 3, valued: 3, added: true, busy: true }) === null);
ok('segunda visita ⇒ «second»; primera y tercera ⇒ nada', K({ ...base, n: 2, visits: 2 }) === 'second' && K({ ...base, n: 2, visits: 1 }) === null && K({ ...base, n: 2, visits: 3 }) === null);
ok('en la segunda visita, si acaba de añadir, manda lo recién añadido', K({ ...base, n: 3, valued: 3, added: true, visits: 2 }) === 'many');
const es = app.slice(0, app.indexOf("a16_one", app.indexOf("a16_one") + 10));
ok('textos literales del encargo', /a16_one:\s+'Has añadido una posición\. Aún faltan precios para calcular su evolución\.'/.test(es)
  && /a16_many:\s+n => `Ya tienes \$\{n\} posiciones\.`/.test(es) && /a16_mix:\s+'Ver cómo se reparte mi cartera'/.test(es)
  && /imp_two_accounts: 'Tienes un ETF en dos cuentas/.test(es));
const render = fnSrc('_aurixA16RenderNote'), visits = fnSrc('_aurixA16Visits');
ok('segunda visita sin cifras de cambio: el texto sólo lleva el número de posiciones', !/%|desde tu última|since your last|change/i.test((es.match(/a16_second:[^\n]+/) || [''])[0]));
ok('ninguna promesa Premium ni cambio de permisos en el aviso', !/premium|plan|paywall|_aurixIsPremium/i.test(render));
ok('el almacenamiento guarda sólo un recuento de visitas (sin cifras ni activos)', /localStorage\.setItem\(K, String\(v\)\)/.test(visits) && !/price|qty|value/.test(visits));
ok('la apertura se anota al VER el reparto tras el clic (≥ 40 % en pantalla), nunca al pintar el aviso', /vis >= Math\.min\(r\.height, window\.innerHeight\) \* 0\.4/.test(fnSrc('_aurixA16Show')) && !/IntersectionObserver/.test(fnSrc('_aurixA16Show')) && !/_aurixRecordFunnelStep/.test(render));
ok('nunca dos confirmaciones a la vez: el aviso de la importación sustituye al del primer activo (mismo tag)', /firstAssetToast'\), \{[^}]*tag: 'asset-added'/.test(app) && /imp_done'\)\(added\), \{[^}]*tag: 'asset-added'/.test(app));
ok('el aviso se pinta desde render() tras los demás avisos', /_aurixInstallRenderBanner\(\); \} catch \(_\) \{\}[^\n]*\n\s+try \{ _aurixA16RenderNote\(\); \}/.test(app));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);

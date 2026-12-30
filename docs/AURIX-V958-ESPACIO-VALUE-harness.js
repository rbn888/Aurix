'use strict';
// ═══════════════════════════════════════════════════════════════════════════════════════════
// AURIX-V958-ESPACIO-VALUE-harness — revisión financiera de la v957 (Marketing, 30-12): las cifras
// nuevas de Espacio se EJECUTAN con los casos de la revisión, no se buscan con expresiones regulares.
//   · Diario: el año de una operación sale de su FECHA REAL (también «15/03/2026»), en hora local.
//   · Objetivos: «100 %» y la barra verde sólo con la meta ALCANZADA (9.960 de 10.000 no lo es).
//   · Lectura de conjunto: «X de N conseguidos» sólo cuenta los objetivos con meta medible; el año del
//     siguiente es una estimación («~ 2029») y con empate no hay «siguiente».
// ═══════════════════════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path'), vm = require('vm');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  → ' + x : '')); } };
function fnSource(name) {
  const i = app.indexOf('\nfunction ' + name + '(');
  if (i < 0) return null;
  let d = 0, s = false;
  for (let k = i + 1; k < app.length; k++) {
    if (app[k] === '{') { d++; s = true; } else if (app[k] === '}') { d--; if (s && !d) return app.slice(i + 1, k + 1); }
  }
  return null;
}
const FNS = ['_wsNum', '_wsNumOrNull', '_wsProjMonthlyRate', '_wsgAssumedRatePct', '_wsgTargetAmount', '_wsgThisMonth0',
  '_wsgThisYear', 'calculateGoalProgress', '_wsJrnDateTs', '_wsJrnYearHtml', '_wsgOverviewHtml'];
const missing = FNS.filter(n => !fnSource(n));
console.log('AURIX-V958-ESPACIO-VALUE — cifras nuevas de Espacio, ejecutadas\n');
ok('0.1 las funciones se extraen del bundle', !missing.length, missing.join(','));
const T = { wsx_jrn_year: 'En {y}', wsx_jrn_closed_one: '1 cerrada', wsx_jrn_closed_n: '{n} cerradas', wsx_jrn_open_one: '1 abierta',
  wsx_jrn_open_n: '{n} abiertas', wsx_goals_done: '{d} de {n} conseguidos', wsx_goals_monthly: '{v} al mes',
  wsx_goals_next: 'siguiente: {name} ({y})', wsg_type_free: 'Objetivo' };
const sb = { console, JSON, Math, Number, Array, Object, String, Date, Set, Map, isNaN, parseFloat, parseInt, Infinity,
  t: k => (k in T ? T[k] : k), _intccEsc: s => String(s), lang: 'es',
  _wsJrnMoney: (v, c) => Math.round(v) + ' ' + (c || 'EUR'), _wsgMoney: (g, v) => Math.round(v) + ' €', _wsgCcy: g => (g && g.currency) || 'EUR',
  _wsgWorking: {}, _wsProject: () => null };
vm.createContext(sb);
const constLine = n => {
  const m = new RegExp('^(?:const|let|var) ' + n + '\\s*=', 'm').exec(app);
  if (!m) return '';
  let d = 0;
  for (let k = m.index; k < app.length; k++) {
    const c = app[k];
    if (c === '{' || c === '(' || c === '[') d++;
    else if (c === '}' || c === ')' || c === ']') d--;
    else if ((c === ';' || c === '\n') && d === 0) return app.slice(m.index, k + 1);
  }
  return '';
};
vm.runInContext(FNS.map(fnSource).filter(Boolean).join('\n'), sb);
// Las dependencias de los motores se resuelven del MISMO bundle, por nombre, la primera vez que hacen falta.
function withDeps(run) {
  for (let i = 0; i < 40; i++) {
    try { return run(); } catch (e) {
      const m = e instanceof ReferenceError || (e && e.name === 'ReferenceError') ? /(\w+) is not defined/.exec(e.message) : null;
      if (!m) throw e;
      const src = fnSource(m[1]) || constLine(m[1]);
      if (!src) throw e;
      vm.runInContext(src, sb);
    }
  }
  throw new Error('dependencias sin resolver');
}
const JY = (...a) => withDeps(() => sb._wsJrnYearHtml(...a));
const GP = (...a) => withDeps(() => sb.calculateGoalProgress(...a));
const OV = (...a) => withDeps(() => sb._wsgOverviewHtml(...a));
const Y = new Date().getFullYear();

console.log('\n1 — Diario · el año sale de la fecha real:');
{
  const res = { currency: 'EUR', currencyMixed: false, list: [
    { open: false, sellDate: '15/03/' + Y, pl: 500 },          // documento antiguo dd/mm/aaaa
    { open: false, sellDate: Y + '-05-01', pl: 100 },
    { open: false, sellDate: (Y - 1) + '-11-20', pl: -40 },    // otro año: fuera
  ] };
  const h = JY(res);
  ok('1.1 una fecha «15/03/aaaa» cuenta en su año (+600 y 2 cerradas, no +100 y 1)', /\+600 EUR/.test(h) && /2 cerradas/.test(h), h);
  ok('1.2 la del año pasado no entra', !/\+560/.test(h) && !/3 cerradas/.test(h), h);
  const local = { currency: 'EUR', list: [{ open: false, sellDate: Y + '-01-01', pl: 10 }, { open: false, sellDate: (Y - 1) + '-12-31', pl: 5 }] };
  const h2 = JY(local);
  ok('1.3 hora local: el 1 de enero es de este año y el 31 de diciembre del anterior', /\+10 EUR/.test(h2) && /1 cerrada/.test(h2), h2);
  const sinFecha = { currency: 'EUR', list: [{ open: false, sellDate: '', pl: 50 }, { open: false, sellDate: Y + '-02-02', pl: 20 }] };
  ok('1.4 una operación sin fecha no se atribuye a ningún año', /\+20 EUR/.test(JY(sinFecha)));
  ok('1.5 con divisas mezcladas no hay cifra del año', JY({ currencyMixed: true, list: res.list }) === '');
}

console.log('\n2 — Objetivos · 100 % sólo con la meta alcanzada:');
{
  const p = GP({ target: 10000, current: 9960, monthly: 100, mode: 'manual', targetYear: null }, null);
  ok('2.1 9.960 de 10.000 no es 100 %', p.pct === 99 && p.state !== 'reached', JSON.stringify({ pct: p.pct, state: p.state }));
  const r = GP({ target: 10000, current: 10000, monthly: 0, mode: 'manual', targetYear: null }, null);
  ok('2.2 10.000 de 10.000 sí', r.pct === 100 && r.state === 'reached');
  const bar = app.indexOf('wssi-prog');
  const barSrc = app.slice(bar - 200, bar + 200);
  ok('2.3 la barra verde depende del ESTADO, no de un número redondeado', /o\.done \? ' is-done'/.test(barSrc), barSrc.slice(0, 160));
}

console.log('\n3 — Lectura de conjunto de los objetivos:');
{
  const goals = [
    { id: 'a', name: 'Coche', target: 10000, current: 2000, monthly: 200, mode: 'manual' },
    { id: 'b', name: 'Viaje', target: 3000, current: 3000, monthly: 0, mode: 'manual' },
    { id: 'c', name: 'Sin meta', target: 0, current: 0, monthly: 50, mode: 'manual' },
  ];
  const h = OV(goals, null);
  ok('3.1 «X de N» deja fuera el objetivo sin meta medible (1 de 2, no 1 de 3)', /1 de 2 conseguidos/.test(h), h);
  ok('3.2 el año del siguiente es una estimación: «~ aaaa»', /siguiente: Coche \(~ \d{4}\)/.test(h), h);
  const tie = [
    { id: 'x', name: 'Uno', target: 1200, current: 0, monthly: 100, mode: 'manual' },
    { id: 'y', name: 'Dos', target: 1200, current: 0, monthly: 100, mode: 'manual' },
  ];
  const ht = OV(tie, null);
  ok('3.3 con empate de año no se nombra «siguiente»', !/siguiente/.test(ht), ht);
  const sync = [goals[0], { id: 's', name: 'Patrimonio', target: 50000, mode: 'sync', monthly: 100 }];
  const hs = OV(sync, { wealth: 0, hasReal: false });
  ok('3.5 un objetivo ligado al patrimonio SIN patrimonio leído no cuenta ni es «siguiente»', /0 de 1 conseguidos/.test(hs) && !/Patrimonio/.test(hs), hs);
  const hr = OV(sync, { wealth: 60000, hasReal: true });
  ok('3.6 con patrimonio leído sí cuenta', /1 de 2 conseguidos/.test(hr), hr);
  ok('3.4 sin ningún objetivo medible no se afirma «0 de 0»', !/0 de 0/.test(OV([goals[2], Object.assign({}, goals[2], { id: 'd' })], null)));
}

console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

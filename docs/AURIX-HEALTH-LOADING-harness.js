'use strict';
// AURIX-HEALTH-LOADING-harness — v876 · P2-SALUD-CARGA: el «19 → 43» al recargar Inteligencia.
// La Salud no se publica con precios a medias: esqueleto sin cifra, valor real con una entrada
// corta al llegar los precios (carga lenta) y, si nunca llegan (fallo), tope de espera y se
// publica lo que haya. Nunca un esqueleto indefinido ni una cifra provisional.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-HEALTH-LOADING — v876 · P2-SALUD-CARGA\n');

const WAIT = Number((app.match(/const _INTCC_HEALTH_WAIT_MS = (\d+);/) || [])[1]);
function ctx(ready) {
  const c = { Date: { now: () => c.__now }, __now: 1e12, Number, Math, timers: [], refreshes: 0,
    setTimeout(fn, ms) { c.timers.push({ fn, at: c.__now + ms }); return c.timers.length; },
    _aurixIntelScheduleRefresh() { c.refreshes++; },
    t: k => ({ intcc_health_wait: 'Calculando tu salud con los precios actuales…' })[k] || k,
    _intccEsc: s => String(s), _intv4T: () => '', _intccClamp: (v, a, b) => Math.max(a, Math.min(b, v)) };
  vm.createContext(c);
  vm.runInContext(`var _aurixPricesReady = ${ready === undefined ? 'undefined' : ready};
    const _INTCC_HEALTH_WAIT_MS = ${WAIT}; let _intccHealthWaitFrom = 0, _intccHealthDeadlineArmed = false, _intccHealthShownWaiting = false;
    ${fnSrc('_intccHealthPending')} ${fnSrc('_intccScoreRingHtml')} ${fnSrc('_intccHealthDialHtml')}`, c);
  c.fire = () => { const due = c.timers.filter(x => x.at <= c.__now); c.timers = c.timers.filter(x => x.at > c.__now); due.forEach(x => x.fn()); };
  return c;
}
const esc = s => String(s);

ok('0 tope de espera declarado y acotado (3–10 s)', WAIT >= 3000 && WAIT <= 10000, WAIT);
ok('1 sin el flag de precios (contexto aislado) no se espera nunca', ctx(undefined)._intccHealthPending() === false);
ok('2 con los precios ya asentados no se espera', ctx(true)._intccHealthPending() === false);

// CARGA LENTA — los precios tardan, pero llegan antes del tope.
{
  const c = ctx(false);
  const t0 = c._intccHealthPending();
  c.__now += 2500; const t25 = c._intccHealthPending();
  vm.runInContext('_aurixPricesReady = true', c);
  const after = c._intccHealthPending();
  ok('3 carga lenta: espera mientras no llegan los precios…', t0 === true && t25 === true);
  ok('4 …y deja de esperar en cuanto llegan (sin agotar el tope)', after === false);
  ok('5 el temporizador del tope se arma UNA sola vez', c.timers.length === 1 && Math.abs(c.timers[0].at - (1e12 + WAIT + 50)) < 1, c.timers.map(x => x.at - 1e12));
}
// FALLO — los precios nunca se asientan: pasado el tope se publica lo que haya.
{
  const c = ctx(false);
  c._intccHealthPending();
  c.__now += WAIT - 1; const before = c._intccHealthPending();
  c.__now += 51; c.fire();
  const afterDeadline = c._intccHealthPending();
  ok('6 fallo: justo antes del tope todavía espera', before === true);
  ok('7 fallo: al vencer el tope dispara un repintado y ya NO espera (nunca carga infinita)', c.refreshes === 1 && afterDeadline === false);
  c.__now += 60000; ok('8 …y no vuelve a esperar en la misma sesión aunque los precios sigan sin llegar', c._intccHealthPending() === false && c.timers.length === 0);
}
// PINTURA
{
  const c = ctx(true);
  const sc = { score: 43, tone: 'amber', label: 'A vigilar' };
  const w = c._intccHealthDialHtml(sc, esc, 'wait'), a = c._intccHealthDialHtml(sc, esc, 'arrive'), n = c._intccHealthDialHtml(sc, esc, '');
  const numOf = h => (h.match(/<div class="intcc-score-num"[^>]*>([\s\S]*?)<\/div>/) || [])[1] || '';
  ok('9 en espera: esqueleto marcado, SIN ninguna cifra ni estado inventado', /data-health-wait="1"/.test(w) && /aria-busy="true"/.test(w)
    && !/\d/.test(numOf(w)) && !/43|A vigilar|intcc-score-arc/.test(w), w);
  ok('10 en espera: anuncia a lectores de pantalla qué está pasando', /aria-label="Calculando tu salud con los precios actuales…"/.test(w));
  ok('11 al llegar: cifra real con la entrada corta (is-arrive) en anillo y estado', /intcc-score-ring is-arrive/.test(a) && />43</.test(a) && /intcc-health-badge is-tone-amber is-arrive/.test(a));
  ok('12 pintura normal: misma cifra sin animación', />43</.test(n) && !/is-arrive|data-health-wait/.test(n));
}
// CABLEADO
{
  const r = fnSrc('_renderIntelligenceCommandCenter');
  ok('13 hero y card móvil pintan el MISMO dial', (r.match(/_intccHealthDialHtml\(score, esc, _healthMode\)/g) || []).length === 2);
  ok('14 la secuencia es espera → llegada (una vez) → normal', /const _healthMode = _healthWait \? 'wait' : \(_healthShown \? 'arrive' : ''\);\s*if \(typeof _intccHealthShownWaiting !== 'undefined'\) _intccHealthShownWaiting = _healthWait;/.test(r));
  ok('15 en espera la lectura del estado tampoco se redacta', /const _healthRead21 = _healthWait\s*\?\s*'<div class="intcc-m-health-read is-wait"/.test(r));
  ok('16 el refresco repinta un dial en espera en cuanto deja de estarlo', /\[data-health-wait="1"\]'\) && typeof _intccHealthPending === 'function' && !_intccHealthPending\(\)/.test(fnSrc('_aurixIntelScheduleRefresh')));
  ok('17 al asentarse el primer refresco de precios se avisa a Inteligencia', /_aurixPricesReady = true;[\s\S]{0,200}_aurixIntelScheduleRefresh\(\)/.test(app));
  ok('18 animaciones cortas y desactivadas con «reducir movimiento»', /intccArcIn 0\.7s/.test(css) && /intccValIn 0\.35s/.test(css)
    && /@media \(prefers-reduced-motion: reduce\) \{[^}]*\.intcc-score-ring\.is-arrive \.intcc-score-arc[^}]*animation: none;/.test(css));
  ok('19 la entrada de la cifra no pisa su centrado (anima `translate`, nunca `transform`)',
    /@keyframes intccValIn \{[^}]*translate: 0 3px;[^}]*\}[^}]*translate: 0 0;/.test(css) && !/@keyframes intccValIn[^\n]*transform/.test(css));
}
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

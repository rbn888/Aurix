'use strict';
// AURIX-PROMOTIONS-V1 — reloj de la invitación sincronizado con el servidor (services/promo-countdown.js).
// Sin navegador: reloj local, temporizador y servidor falsos.
const C = require('../services/promo-countdown.js');

let pass = 0, fail = 0;
const ok = (n, c, info) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (info ? '  →  ' + info : '')); } };

const H = 3600e3, SERVER0 = Date.parse('2026-12-22T07:00:00.000Z');
const iso = (ms) => new Date(ms).toISOString();

function rig({ skew = 0, expiresIn = 15 * H, state = 'open', failFetch = false } = {}) {
  let local = SERVER0 - skew, calls = [], painted = [], timers = [];
  let server = { expiresAt: expiresIn === null ? null : SERVER0 + expiresIn, state };
  const cd = C.createCountdown({
    now: () => local,
    fetchState: async (open) => { calls.push(open); if (failFetch) throw new Error('offline');
      return { state: server.state, serverNow: iso(local + skew), expiresAt: server.expiresAt === null ? null : iso(server.expiresAt), invitationId: 'i1' }; },
    onChange: (v) => painted.push(v),
    setInterval: (fn) => { timers.push(fn); return timers.length; },
    clearInterval: (id) => { timers[id - 1] = null; },
  });
  return { cd, calls, painted, server, tick: (ms) => { local += ms; timers.forEach((f) => f && f()); }, set fail(v) { failFetch = v; }, timers };
}

(async () => {
  {
    const r = rig();
    const v = await r.cd.visible();
    ok('1 al hacerse visible pide ABRIR una vez y pinta 15:00:00', r.calls.join() === 'true' && C.parts(v.remaining).join(':') === '15:00:00');
    r.tick(1000);
    ok('2 los segundos avanzan en local sin pedir al servidor', r.calls.length === 1 && C.parts(r.cd.current().remaining).join(':') === '14:59:59');
    for (let i = 0; i < 60; i++) r.tick(1000);
    ok('3 un minuto después, 0 peticiones más', r.calls.length === 1 && C.parts(r.cd.current().remaining).join(':') === '14:58:59');
  }
  {
    const fast = rig({ skew: -2 * H });   // el móvil va 2 h ADELANTADO
    const slow = rig({ skew: 3 * H });    // o 3 h atrasado
    const a = await fast.cd.visible(), b = await slow.cd.visible();
    ok('4 el reloj del dispositivo no cambia la cuenta atrás (adelantado o atrasado)', Math.round(a.remaining / 1000) === 15 * 3600 && Math.round(b.remaining / 1000) === 15 * 3600);
  }
  {
    const r = rig({ expiresIn: 3000 });
    await r.cd.visible();
    r.tick(1000); r.tick(1000); r.tick(1000);
    ok('5 caduca con la app abierta: estado expired y el temporizador se para', r.cd.current().kind === 'expired' && r.timers.every((t) => t === null));
  }
  {
    const r = rig();
    await r.cd.visible();
    r.server.state = 'expired';
    const can = await r.cd.beforeAccept();
    ok('6 antes de aceptar vuelve a preguntar; si el servidor dice caducada, no se acepta', !can && r.calls.join() === 'true,false');
    const r2 = rig();
    await r2.cd.visible();
    ok('7 aceptar en el último segundo: si el servidor aún la da por abierta, sí', await r2.cd.beforeAccept());
  }
  {
    const r = rig();
    await r.cd.visible();
    r.fail = true;
    const v = await r.cd.revalidate();
    ok('8 sin conexión al revalidar: no se inventa una cuenta atrás (unknown)', v.kind === 'unknown');
    ok('9 y no se puede aceptar sin verificar', !(await r.cd.beforeAccept()));
    r.fail = false;
    ok('10 al volver la conexión recupera la MISMA caducidad', C.parts((await r.cd.revalidate()).remaining).join(':') === '15:00:00');
  }
  {
    const r = rig();
    await r.cd.visible();
    await r.cd.revalidate(); await r.cd.revalidate();
    ok('11 revalidar (foco, otra pestaña) nunca emite: solo pregunta', r.calls.join() === 'true,false,false');
  }
  {
    const r = rig({ expiresIn: null });
    const v = await r.cd.visible();
    ok('12 invitación sin caducidad: sin reloj', v.kind === 'open' && v.noExpiry && r.timers.length === 0);
    const f = rig({ state: 'full' });
    ok('13 tanda llena / no elegible: no hay reloj', (await f.cd.visible()).kind === 'full');
  }
  ok('14 formato con ceros', C.parts(3723000).join(':') === '01:02:03' && C.parts(-5).join(':') === '00:00:00');

  console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();

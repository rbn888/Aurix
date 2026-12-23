(function (root) {
  'use strict';
  // AURIX-PROMOTIONS-V1 · RELOJ DE LA INVITACIÓN, SINCRONIZADO CON EL SERVIDOR.
  //
  // El servidor es la única fuente de verdad (academy.offer_open / academy.offer_state devuelven `expiresAt`
  // CONGELADO y `serverNow`). Este módulo solo pinta la cuenta atrás sin fiarse del reloj del dispositivo:
  //   · desfase = serverNow − hora local en el momento de la respuesta (corrige un reloj adelantado o atrasado);
  //   · los segundos avanzan EN LOCAL (sin una petición por segundo);
  //   · se vuelve a preguntar al servidor al recuperar el foco, al volver la conexión y ANTES de aceptar;
  //   · si no se puede verificar, NO se inventa una cuenta atrás: estado `unknown` y no se ofrece aceptar.
  // Funciones puras + un controlador pequeño con dependencias inyectadas (fetchState, now, setInterval…),
  // así se prueba sin navegador (docs/AURIX-PROMOTIONS-COUNTDOWN-harness.js).

  function parse(state, localAtResponse) {
    if (!state || typeof state.state !== 'string' || typeof state.serverNow !== 'string') return null;
    var server = Date.parse(state.serverNow);
    if (!isFinite(server)) return null;
    var expires = state.expiresAt == null ? null : Date.parse(state.expiresAt);
    if (state.expiresAt != null && !isFinite(expires)) return null;
    return { state: state.state, expiresAt: expires, skew: server - localAtResponse, invitationId: state.invitationId || null };
  }

  // Lo que se pinta en un instante local `localNow`. Nunca negativo; al llegar a cero, caducada.
  function view(snap, localNow) {
    if (!snap) return { kind: 'unknown' };
    if (snap.state !== 'open') return { kind: snap.state };
    if (snap.expiresAt === null) return { kind: 'open', noExpiry: true, remaining: null };
    var remaining = snap.expiresAt - (localNow + snap.skew);
    if (remaining <= 0) return { kind: 'expired', remaining: 0 };
    return { kind: 'open', noExpiry: false, remaining: remaining };
  }

  function parts(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return [h, m, sec].map(function (n) { return n < 10 ? '0' + n : String(n); });
  }

  // deps: { fetchState(open:boolean) → Promise<state>, now() → ms, onChange(view), setInterval, clearInterval }
  function createCountdown(deps) {
    var snap = null, timer = null, last = null;
    function paint() {
      var v = view(snap, deps.now());
      var key = v.kind + ':' + (v.remaining == null ? '' : Math.floor(v.remaining / 1000));
      if (key !== last) { last = key; deps.onChange(v); }
      if (v.kind !== 'open' || v.noExpiry) stop();
    }
    function stop() { if (timer) { deps.clearInterval(timer); timer = null; } }
    function start() { if (!timer) timer = deps.setInterval(paint, 1000); }
    function sync(open) {
      return Promise.resolve().then(function () { return deps.fetchState(!!open); }).then(function (s) {
        snap = parse(s, deps.now());
      }, function () {
        snap = null;              // sin verificar no hay reloj
      }).then(function () { paint(); var v = view(snap, deps.now()); if (v.kind === 'open' && !v.noExpiry) start(); return v; });
    }
    return {
      // La tarjeta Founders se ha hecho visible de verdad (en pantalla y con la app en primer plano).
      visible: function () { return sync(true); },
      // Foco recuperado, conexión de vuelta, otra pestaña aceptó…: se pregunta, nunca se emite.
      revalidate: function () { return sync(false); },
      // Antes de aceptar: estado fresco del servidor. Solo se puede seguir si sigue abierta.
      beforeAccept: function () { return sync(false).then(function (v) { return v.kind === 'open'; }); },
      stop: stop,
      current: function () { return view(snap, deps.now()); }
    };
  }

  var api = { parse: parse, view: view, parts: parts, createCountdown: createCountdown };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AurixPromoCountdown = api;
})(this);

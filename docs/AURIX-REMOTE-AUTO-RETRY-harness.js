'use strict';
// AURIX-REMOTE-AUTO-RETRY-harness — v920 · una lectura fallida del servidor se reintenta sola (5 · 15 · 30 · 60 s y
// luego cada 60 s), el indicador dice «Reintentando…» / «Sin sincronizar», y al recuperarse se calla. Ejecuta los
// bytes reales de `_aurixRemoteRetryNote` / `_aurixRemoteRetryReset` con reloj y servidor simulados.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
const fnSrc = n => braceSlice(app, app.indexOf('function ' + n + '('));
let pass = 0, fail = 0;
const ok = (n, cond, x) => { if (cond) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
console.log('AURIX-REMOTE-AUTO-RETRY — la lectura fallida se reintenta sola\n');

function world(serverDownFor) {
  const timers = []; let now = 0; const badge = { state: null }; const delays = []; let reads = 0;
  const c = {
    Math, console, navigator: { onLine: true }, currentUser: { id: 'u1' },
    _aurixRemoteLoadOutcome: 'failed',
    setTimeout: (f, ms) => { delays.push(ms); const t = { f, at: now + ms }; timers.push(t); return t; },
    clearTimeout: t => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); },
    _setSaveStatus: st => { badge.state = st; },
    document: { getElementById: () => ({ getAttribute: () => badge.state }) },
  };
  vm.createContext(c);
  vm.runInContext('var _aurixRemoteRetryTimer = null, _aurixRemoteRetryN = 0, _aurixRemoteRetryOwnsBadge = false; var _AURIX_REMOTE_RETRY_S = ' +
    /var _AURIX_REMOTE_RETRY_S = (\[[^\]]+\])/.exec(app)[1] + ';\n' + fnSrc('_aurixRemoteRetryReset') + '\n' + fnSrc('_aurixRemoteRetryNote'), c);
  // Resync simulado: lee el servidor y, como el real, avisa tras el resultado.
  c._aurixResyncFromRemote = async () => { reads++; c._aurixRemoteLoadOutcome = reads > serverDownFor ? 'ok-row' : 'failed'; c._aurixRemoteRetryNote(); };
  const run = async ms => { const end = now + ms; for (;;) { timers.sort((a, b) => a.at - b.at); const t = timers[0]; if (!t || t.at > end) break; timers.shift(); now = t.at; await t.f(); } now = end; };
  return { c, badge, delays, run, reads: () => reads, pending: () => timers.length };
}

(async () => {
  { const w = world(2); w.c._aurixRemoteRetryNote();
    ok('1 · tras el fallo se planifica un reintento a los 5 s y el indicador dice «Reintentando…»', w.delays[0] === 5000 && w.badge.state === 'retrying', JSON.stringify(w.delays) + ' ' + w.badge.state);
    await w.run(60000);
    ok('2 · reintenta a los 5, 20 y 50 s y se recupera en la 3.ª lectura', w.reads() === 3 && w.c._aurixRemoteLoadOutcome === 'ok-row', w.reads() + ' ' + JSON.stringify(w.delays));
    ok('3 · recuperado: el indicador se oculta y no queda nada planificado', w.badge.state === 'hidden' && w.pending() === 0, w.badge.state + ' ' + w.pending()); }
  { const w = world(99); w.c._aurixRemoteRetryNote(); await w.run(5000 + 15000 + 30000 + 60000 + 60000 + 1);
    ok('4 · escalera 5 · 15 · 30 · 60 · 60 s', JSON.stringify(w.delays.slice(0, 5)) === '[5000,15000,30000,60000,60000]', JSON.stringify(w.delays));
    ok('5 · agotada la primera tanda dice «Sin sincronizar» y sigue intentándolo', w.badge.state === 'failed' && w.pending() === 1, w.badge.state); }
  { const w = world(0); w.c._aurixRemoteRetryNote(); w.c._aurixRemoteRetryNote(); w.c._aurixRemoteRetryNote();
    ok('6 · avisos repetidos no apilan temporizadores', w.pending() === 1); }
  { const w = world(0); w.c.navigator.onLine = false; w.c._aurixRemoteRetryNote();
    ok('7 · sin conexión el indicador dice «Sin conexión»', w.badge.state === 'offline'); }
  { const w = world(0); w.c.currentUser = null; w.c._aurixRemoteRetryNote();
    ok('8 · sin sesión no se planifica nada', w.pending() === 0); }
  { const w = world(0); w.c._aurixRemoteLoadOutcome = 'ok-row'; w.badge.state = 'failed'; w.c._aurixRemoteRetryNote();
    ok('9 · una lectura buena no oculta un «Sin sincronizar» que no puso el reintento (fallo de guardado)', w.badge.state === 'failed'); }
  ok('10 · conectado: cada resultado de lectura avisa al reintento (3 rutas)', (app.match(/_aurixRemoteRetryNote === 'function'\) _aurixRemoteRetryNote\(\);/g) || []).length === 3);
  ok('11 · se reinicia al cambiar de cuenta', /_aurixUnionPushPending = false; \} catch \(_\) \{\}[^\n]*\n\s*try \{ _aurixRemoteRetryReset\(\); \}/.test(app));
  ok('12 · al volver la conexión se relee el servidor', /addEventListener\('online', async \(\) => \{ try \{ if \(_aurixRemoteLoadOutcome === 'failed'\)/.test(app));
  console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();

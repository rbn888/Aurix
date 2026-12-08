'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-D24-TELEMETRY-harness — v906 · medición del % de 24H (sólo observa)
// ═════════════════════════════════════════════════════════════════
// El 08-12 la misma cartera publicó +0,76 % → +6,99 % → +1,85 % entre recargas. Sin evidencia no se toca
// el motor. Se mide: traza local por usuario y, al servidor, sólo la CAUSA de un salto (texto, sin cifras).
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };

console.log('AURIX-D24-TELEMETRY — medición del % de 24H\n');

function mk(uid, load) {
  const store = Object.create(null), sent = [];
  const ctx = { Math, Number, JSON, Date, Array, String,
    _aurixActiveUserId: uid, currentUser: uid ? { id: uid } : null,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    supabaseClient: { from: tbl => ({ insert: row => { sent.push({ tbl, row }); return Promise.resolve({ error: null }); } }) } };
  vm.createContext(ctx);
  vm.runInContext([
    "const _AURIX_D24_KEY = 'aurix_d24_trace_v1';",
    'let _AURIX_D24_LOAD = ' + JSON.stringify(load || 'L1') + ';',
    'let _aurixD24RemoteOff = false;',
    fnSrc('_aurixD24Key'), fnSrc('_aurixD24Read'), fnSrc('_aurixD24Cause'), fnSrc('_aurixD24Observe'), fnSrc('_aurixD24Remote'),
    'this.obs = _aurixD24Observe; this.read = () => _aurixD24Read(_aurixD24Key()); this.setLoad = v => { _AURIX_D24_LOAD = v; };',
  ].join('\n'), ctx);
  return { ctx, store, sent };
}
const H = 3600e3, T0 = Date.UTC(2026, 11, 8, 10, 0, 0);
const P = (pct, o) => Object.assign({ returnPct: pct, startAt: T0 - 24 * H, endAt: T0, observations: 96, flowCount: 0, externalFlowCount: 0, tradeFlowCount: 0, unmatchedFlows: 0 }, o || {});

console.log('1 — traza local:');
{ const m = mk('u1');
  m.ctx.obs(P(0.76), T0); m.ctx.obs(P(0.76), T0 + 4e3); m.ctx.obs(P(0.80, { endAt: T0 + 60e3 }), T0 + 60e3);
  const st = m.ctx.read();
  ok('sólo se apunta cuando la cifra o su ventana cambian', st.e.length === 2, String(st.e.length));
  ok('clave por usuario', Object.keys(m.store).every(k => k === 'aurix_d24_trace_v1_u1'));
  ok('acotada a 40 entradas', (() => { for (let i = 0; i < 60; i++) m.ctx.obs(P(i / 100, { endAt: T0 + i }), T0 + i); return m.ctx.read().e.length === 40; })()); }
{ const m = mk(null); m.ctx.obs(P(1), T0);
  ok('sin usuario activo no se guarda nada', Object.keys(m.store).length === 0); }

console.log('\n2 — causa de un salto (≥ 1 punto en < 1 h):');
const jump = (a, b, loads) => { const m = mk('u1', loads ? loads[0] : 'L1'); m.ctx.obs(a, T0); if (loads) m.ctx.setLoad(loads[1]); m.ctx.obs(b, T0 + 5 * 60e3); return m.sent.map(x => x.row.step); };
ok('cambió el punto de partida → anchor', JSON.stringify(jump(P(0.76), P(6.99, { startAt: T0 - 20 * H }))) === '["d24_jump_anchor"]');
ok('la historia llegó distinta → series', JSON.stringify(jump(P(0.76), P(6.99, { observations: 12 }))) === '["d24_jump_series"]');
ok('entró un flujo en la ventana → flows', JSON.stringify(jump(P(0.76), P(6.99, { externalFlowCount: 1 }))) === '["d24_jump_flows"]');
ok('mismos datos y otra cifra → compute', JSON.stringify(jump(P(0.76), P(6.99))) === '["d24_jump_compute"]');
ok('dato nuevo al final → end', JSON.stringify(jump(P(0.76), P(6.99, { endAt: T0 + 5 * 60e3 }))) === '["d24_jump_end"]');
ok('cruzando una recarga lleva _reload', JSON.stringify(jump(P(0.76), P(6.99, { startAt: T0 - 20 * H }), ['L1', 'L2'])) === '["d24_jump_anchor_reload"]');
ok('menos de 1 punto: no se envía nada', jump(P(0.76), P(1.5, { endAt: T0 + 60e3 })).length === 0);
{ const m = mk('u1'); m.ctx.obs(P(0.76), T0); m.ctx.obs(P(6.99), T0 + 2 * H);
  ok('separadas más de 1 h: no es un salto', m.sent.length === 0); }

console.log('\n3 — lo que sale del dispositivo:');
{ const m = mk('u1'); m.ctx.obs(P(0.76), T0); m.ctx.obs(P(6.99), T0 + 60e3); m.ctx.obs(P(0.5), T0 + 120e3); m.ctx.obs(P(7), T0 + 180e3);
  ok('una vez al día por causa', m.sent.length === 1, JSON.stringify(m.sent));
  ok('a funnel_events, sólo el paso (sin cifra, sin fecha, sin usuario)', m.sent.length === 1 && m.sent[0].tbl === 'funnel_events' && JSON.stringify(Object.keys(m.sent[0].row)) === '["step"]');
  ok('el paso cumple el CHECK de la tabla', /^[a-z0-9_]{1,40}$/.test(m.sent[0].row.step)); }
ok('lista cerrada: sólo pasos d24_jump_*', /if \(_aurixD24RemoteOff \|\| !\/\^d24_jump_\[a-z\]\+\(_reload\)\?\$\/\.test\(step\)\) return;/.test(fnSrc('_aurixD24Remote')));

console.log('\n4 — sólo observa:');
{ const src = fnSrc('_aurixPanelRet24');
  ok('se llama justo antes de devolver, envuelta (un fallo no cambia la cifra)', /try \{ _aurixD24Observe\(p, now\); \} catch \(_\) \{\}\s*\n\s*return \{ pct: p\.returnPct, money, endAt: p\.endAt \};/.test(src));
  ok('no escribe en p', !/p\.[a-zA-Z]+\s*=[^=]/.test(fnSrc('_aurixD24Observe'))); }

console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

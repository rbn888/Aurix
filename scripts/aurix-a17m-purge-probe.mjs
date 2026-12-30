#!/usr/bin/env node
// A17M · revisión financiera 3 — la caché persistida de series de Mercado (`aurix.market.snapshots.v1`)
// dice QUÉ activos consultó una cuenta. Tras un cambio de usuario en el mismo dispositivo no puede quedar
// legible: ni en disco ni en la copia en memoria. Un cierre de sesión del MISMO usuario la conserva (son
// series públicas y el sello de propietario sobrevive para detectar el cambio siguiente).
//
//   node scripts/aurix-a17m-purge-probe.mjs [--engine=webkit]
import { setup, chromium, webkit } from './_a17m-lib.mjs';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const ENGINE = arg('engine', 'chromium') === 'webkit' ? webkit : chromium;
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
const env = await setup({ engine: ENGINE });
console.log(`A17M · caché de Mercado por cuenta (${ENGINE.name()})\n`);
const o = await env.open({});
await o.p.waitForTimeout(400); await o.ev(`switchTab('market')`);
const snap = () => o.ev(`(function(){ var raw = localStorage.getItem('aurix.market.snapshots.v1'); var n = 0; try { n = raw ? JSON.parse(raw).entries.length : 0; } catch(_) {} return { disk: n, mem: (typeof _aurixMktSnapCache !== 'undefined' && _aurixMktSnapCache) ? _aurixMktSnapCache.size : 0, hist: _marketHistoryCache.size }; })()`);
let s0 = await snap();
for (let i = 0; i < 40 && !(s0.disk > 0); i++) { await o.p.waitForTimeout(250); s0 = await snap(); }
ok('la cuenta A ha dejado series en la caché (disco y memoria)', s0.disk > 0 && s0.hist > 0, JSON.stringify(s0));
// Mismo usuario: cerrar sesión no la toca.
await o.ev(`_clearLocalUserState(_AURIX_PURGE.SAME_USER)`);
const s1 = await snap();
ok('cierre de sesión del mismo usuario: la caché se conserva', s1.disk === s0.disk, JSON.stringify(s1));
// Cambio de usuario.
const owner = await o.ev(`_aurixCacheOwner()`);
await o.ev(`(function(){ if (!_aurixCacheOwner()) localStorage.setItem(_AURIX_CACHE_OWNER_KEY, 'user-a'); _aurixEnforceCacheOwner('user-b-' + Date.now()); })()`);
const s2 = await snap();
ok('cambio de usuario: la clave desaparece del disco', s2.disk === 0, JSON.stringify(s2));
ok('cambio de usuario: ni la copia en memoria ni las series hidratadas quedan legibles', s2.mem === 0 && s2.hist === 0, JSON.stringify(s2));
const raw = await o.ev(`localStorage.getItem('aurix.market.snapshots.v1')`);
ok('y ninguna escritura tardía la recrea con las series de A', raw == null, String(raw).slice(0, 80));
ok('sin errores de página', !o.errs.length, o.errs.slice(0, 2).join(' | '));
void owner;
await o.ctx.close(); await env.close();
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

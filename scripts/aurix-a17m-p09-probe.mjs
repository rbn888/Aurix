#!/usr/bin/env node
// A17M · P09 — nombres accesibles en el idioma activo: la estrella de la fila y la de la ficha dicen
// «Seguir [activo]» / «Dejar de seguir [activo]» (EN «Watch …» / «Unwatch …») con su estado pulsado, y el
// cierre de la ficha dice «Cerrar ficha» (EN «Close details»). Lee el árbol accesible del navegador.
//
//   node scripts/aurix-a17m-p09-probe.mjs [--lang=en] [--engine=webkit]
import { setup, chromium, webkit } from './_a17m-lib.mjs';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const LANG = arg('lang', 'es');
const ENGINE = arg('engine', 'chromium') === 'webkit' ? webkit : chromium;
const TX = LANG === 'en' ? { on: 'Watch ', off: 'Unwatch ', close: 'Close details' } : { on: 'Seguir ', off: 'Dejar de seguir ', close: 'Cerrar ficha' };
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
const env = await setup({ engine: ENGINE });
console.log(`A17M · P09 — nombres accesibles de Mercado (${ENGINE.name()}, ${LANG})\n`);
const o = await env.open({ lang: LANG });
await o.p.waitForTimeout(400); await o.ev(`currentMarketTab='all'; switchTab('market')`); await o.p.waitForTimeout(1500);
const star = sym => o.ev(`(function(){ var b = document.querySelector('#marketList .market-row[data-symbol="${sym}"] .watchlist-btn'); return b ? { label: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed') } : null; })()`);
const s0 = await star('AAPL');
ok(`fila sin seguir: «${TX.on}Apple Inc.»`, !!s0 && s0.label === TX.on + 'Apple Inc.' && s0.pressed === 'false', JSON.stringify(s0));
await o.p.click('#marketList .market-row[data-symbol="AAPL"] .watchlist-btn'); await o.p.waitForTimeout(400);
const s1 = await star('AAPL');
ok(`al seguir: «${TX.off}Apple Inc.» y pulsado`, !!s1 && s1.label === TX.off + 'Apple Inc.' && s1.pressed === 'true', JSON.stringify(s1));
// El árbol accesible real (no sólo el atributo).
const ax = await o.p.getByRole('button', { name: TX.off + 'Apple Inc.' }).count().catch(() => -1);
ok('el lector lo encuentra por ese nombre', ax >= 1, String(ax));
// Ficha.
await o.ev(`_aurixMktOpenSymbol('MSFT')`); await o.p.waitForTimeout(700);
const fx = await o.ev(`(function(){ var w = document.getElementById('mktPrvWatchBtn'), c = document.getElementById('mktPrvClose'); return { w: w && w.getAttribute('aria-label'), wp: w && w.getAttribute('aria-pressed'), c: c && c.getAttribute('aria-label') }; })()`);
ok(`la estrella de la ficha tiene nombre («${TX.on}Microsoft…») y estado, no «★»`, !!fx.w && fx.w.startsWith(TX.on) && /Microsoft/.test(fx.w) && fx.wp === 'false', JSON.stringify(fx));
ok(`el cierre de la ficha dice «${TX.close}»`, fx.c === TX.close, JSON.stringify(fx));
await o.p.click('#mktPrvWatchBtn'); await o.p.waitForTimeout(300);
const fx2 = await o.ev(`(function(){ var w = document.getElementById('mktPrvWatchBtn'); return { w: w.getAttribute('aria-label'), wp: w.getAttribute('aria-pressed') }; })()`);
ok(`al pulsarla: «${TX.off}…» y pulsada`, String(fx2.w || '').startsWith(TX.off) && fx2.wp === 'true', JSON.stringify(fx2));
const row = await o.ev(`(function(){ var b = document.querySelector('#marketList .market-row[data-symbol="MSFT"] .watchlist-btn'); return b ? b.getAttribute('aria-label') : null; })()`);
ok('y la estrella de la fila de detrás se sincroniza con su nombre', !!row && row.startsWith(TX.off), String(row));
ok('sin errores de página', !o.errs.length, o.errs.slice(0, 2).join(' | '));
await o.ctx.close(); await env.close();
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

'use strict';
// AURIX-SUMMARY-HEADER-NO-SHIFT-harness — v971 · la cabecera del Resumen no cambia de altura al llegar la Salud.
// Causa medida (main a3628ec3, 1440 px): mientras espera los precios, la línea de carga de la cápsula de Salud era una
// CAJA de 150 px; «· Ver análisis» no cabía al lado, bajaba a una segunda línea y la cápsula medía 64 px (42 px con la
// palabra) ⇒ la cabecera pasaba de 394 a 376 px (CLS 0,064 en la sonda del embudo Free). Como caja medía además 2 px
// más que el texto. Ahora es un trozo de texto (inline) del ancho de una palabra real: misma altura en espera y con
// la Salud en 360/390/768/1024/1440, ES y EN (medido con scripts/_ffn-lib.mjs, persona sintética).
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-SUMMARY-HEADER-NO-SHIFT — la cabecera del Resumen no salta al llegar la Salud\n');
const m = css.match(/\.aurix-signal\.is-wait \.aurix-signal-msg \{([^}]*)\}/);
const rule = m ? m[1] : '';
ok('1 · la línea de espera es texto (display: inline), no una caja con alto propio', /display:\s*inline;/.test(rule));
ok('2 · sin ancho fijo de caja (el de 150 px partía la línea en escritorio)', !/(^|[\s;])width:/.test(rule) && !/inline-block/.test(rule));
ok('3 · reserva el ancho de una palabra real (≤ 96 px) para que «· Ver análisis» quepa al lado', (() => { const p = rule.match(/padding-right:\s*(\d+)px/); return p && +p[1] >= 60 && +p[1] <= 96; })());
ok('4 · sigue siendo una línea de carga (transparente, con fondo y pulso)', /color:\s*transparent/.test(rule) && /background:/.test(rule) && /intccSkelPulse/.test(rule));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

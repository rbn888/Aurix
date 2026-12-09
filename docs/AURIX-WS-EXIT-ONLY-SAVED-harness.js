'use strict';
// AURIX-WS-EXIT-ONLY-SAVED-harness — v916 · M15: el aviso de «cambios sin guardar» sólo cuando hay algo GUARDADO
// que perder (documento o escenario abierto y modificado), y con botones de verdad (no tarjetas vacías).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-WS-EXIT-ONLY-SAVED\n');
ok('herramienta: sólo con documento guardado', /_wsToolDirty === true && !!_wsToolEditId && _wsCanPersist\(\)/.test(app));
ok('escenario: sólo con escenario guardado', /_wshView === 'scenario' && !!_wsbEditId && _wsbDirty === true/.test(app));
ok('los dos avisos usan la versión compacta', (app.match(/title: t\('wsexit_title'\), text: t\('wsexit_text'\), compact: true,/g) || []).length === 2);
ok('el modal marca la variante compacta', /class="ws-modal is-choice\$\{o\.compact \? ' is-compact' : ''\}"/.test(app));
ok('botones: etiqueta centrada, 46 px, sin partir la palabra', /\.ws-modal\.is-compact \.ws-modal-choice \{ min-height: 46px;[^}]*justify-content: center; text-align: center;/.test(css) && /\.ws-modal\.is-compact \.ws-modal-choice, \.ws-modal\.is-compact \.ws-modal-btn \{ white-space: nowrap; \}/.test(css));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

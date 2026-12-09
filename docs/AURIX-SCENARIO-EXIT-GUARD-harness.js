'use strict';
// AURIX-SCENARIO-EXIT-GUARD-harness — v876 · P1-03: Escenarios sigue la MISMA regla que las herramientas:
// abrir y salir sin tocar ⇒ sin aviso; editar y salir ⇒ «Tienes cambios sin guardar».
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-SCENARIO-EXIT-GUARD — v876 · P1-03\n');
ok('a entrar en Escenarios reinicia «tocado»', /if \(k === 'scenario'\) _wsbTouched = false;/.test(app));
ok('b editar un supuesto o la moneda marca «tocado»', /if \(changed\) \{ _wsbDirty = true; _wsbTouched = true; \}/.test(app) && /_wsbParamsSet\(\{ currency: c \}\); _wsbDirty = true; _wsbTouched = true;/.test(app));
// v916 · M15 — RE-DECIDIDO (informe 09-12): además, sólo sobre un escenario YA GUARDADO (`_wsbEditId`); un
// cálculo nuevo es de usar y tirar y preguntar en cada uno era ruido.
ok('c la salida pregunta sólo con cambios, en un escenario guardado, cuenta que guarda y comparación válida', /scen = !dirty && _wshView === 'scenario' && !!_wsbEditId && _wsbDirty === true && _wsbTouched === true && _wsCanPersist\(\) && !!\(_wsbTwoWay\(\) \|\| \{\}\)\.ok;/.test(app));
ok('d mismas opciones que las herramientas (Guardar / Salir sin guardar / Cancelar)', /run: \(\) => \{ restoreS\(\); _wsbSaveInstance\(\); \}/.test(app) && /run: \(\) => \{ _wsbTouched = false; _wsNavBack\(\); \}/.test(app));
ok('e la regla de las herramientas: cambios reales sobre un documento guardado (v916)', /dirty = _wshView === 'tool' && _wsToolDirty === true && !!_wsToolEditId && _wsCanPersist\(\);/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

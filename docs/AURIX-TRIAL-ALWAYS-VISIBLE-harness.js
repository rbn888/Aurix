'use strict';
// AURIX-TRIAL-ALWAYS-VISIBLE-harness — v890 · P0-1 / P0-2 (auditoría usuario nuevo 07-12)
// CONTRATO: (1) la pantalla de planes —destino del regalo y de TODOS los muros— pone la prueba DELANTE mientras el
// SERVIDOR la confirme para la cuenta («0 € hoy», «Empezar mis N días gratis», aviso de tarjeta tranquilo), y la
// consulta al abrirse; (2) Membresía dice que la prueba está esperando. Sin confirmación del servidor: nada se promete.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-TRIAL-ALWAYS-VISIBLE — v890\n');
const inner = n => braceSlice(app, app.indexOf('function ' + n + '('));
const cx = { Math, Number, String, _aurixTrialSrv: { loaded: true, eligible: true, days: 30, uid: 'u1' }, _aurixWoUid: () => 'u1' };
vm.createContext(cx); vm.runInContext(inner('_pwTrialDays'), cx);
ok('1 · prueba confirmada por el servidor para ESTA cuenta → 30', cx._pwTrialDays() === 30);
cx._aurixTrialSrv.uid = 'otra'; ok('2 · confirmación de otra cuenta → 0 (nada se promete)', cx._pwTrialDays() === 0);
cx._aurixTrialSrv = { loaded: true, eligible: false, days: 0, uid: 'u1' }; ok('3 · no elegible → 0', cx._pwTrialDays() === 0);
cx._aurixTrialSrv = { loaded: false, eligible: false, days: 0, uid: '' }; ok('4 · sin respuesta todavía → 0 (fail closed)', cx._pwTrialDays() === 0);
const pc = inner('_planCard');
ok('5 · cada plan abre con la prueba: «N días gratis», «0 € hoy» y después el precio real', /const trial = _pwTrialDays\(\);\n    if \(trial\) \{/.test(pc) && /t\('pw_trial_lead'\)\(trial\)/.test(pc) && /t\('pw_trial_after_year'\)/.test(pc) && /t\('pw_trial_after_month'\)/.test(pc));
ok('6 · el botón dice «Empezar mis N días gratis» y sigue llevando al checkout (que aplica la prueba en el servidor)', /data-premium-buy="\$\{esc\(row\.billing_interval\)\}">\$\{esc\(t\('pw_trial_cta'\)\(trial\)\)\}/.test(pc));
ok('7 · el pie cambia «se activa en cuanto se confirma el pago» por el aviso tranquilo de tarjeta', /\(!managed && _pwTrialDays\(\)\) \? t\('pw_trial_micro'\) : t\('pw_micro'\)/.test(app));
ok('8 · la pantalla consulta la prueba al abrirse y se repinta al llegar', /_aurixTrialSrvLoad\(\)\.then\(\(\) => \{ if \(_open && _el && _pwTrialDays\(\)\) \{ _el\.innerHTML = _buildHtml\(\); _focusClose\(\); \} \}\)/.test(app));
ok('9 · Membresía: «Tienes N días de Premium gratis esperándote» y el botón la empieza', /offerDesc\.textContent = t\('settingsTrialWaiting'\)\(d\);/.test(app) && /offerCta\.textContent  = t\('pw_trial_cta'\)\(d\);/.test(app) && /settingsTrialWaiting: d => `Tienes \$\{d\} días de Premium gratis esperándote/.test(app));
ok('10 · el regalo («Activar mis 30 días gratis») sigue abriendo la pantalla de planes, que ahora la pone delante', /_aurixWoClose\('cta'\);\n      try \{ openUpgradeIntent\(\{ featureKey: 'intelligence\.full', source: 'welcome-offer' \}\); \} catch \(_\) \{\}/.test(app));
ok('10b · el anual dice lo que se COBRA (69,99 € al año) y el mensual equivalente sólo entre paréntesis', /pw_trial_after_year:  \(pm, py\) => pm \? `Después, \$\{py\} al año \(\$\{pm\}\/mes\)`/.test(app) && /`Then \$\{py\} a year \(\$\{pm\}\/month\)`/.test(app));
ok('11 · textos en los dos idiomas', /pw_trial_cta:         d => `Start my \$\{d\} free days`/.test(app) && /pw_trial_micro:       'We ask for your card/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

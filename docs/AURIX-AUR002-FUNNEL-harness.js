'use strict';
// AURIX-AUR002-FUNNEL-harness — medición comercial (AUR-002)
// CONTRATO: la lista cerrada de `funnel_events` admite la importación (abrir, plantilla, leída, añadida y errores
// por tipo), el paywall, el plan elegido y la vuelta diaria; sigue rechazando todo lo demás. Cada paso nuevo se
// emite desde su único sitio y NO se duplica lo que el servidor ya sabe (registro, primera posición, Checkout,
// prueba, pago). La consulta del embudo es de sólo lectura y sin datos personales.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const sql = fs.readFileSync(path.join(__dirname, '..', 'db', 'aur002_funnel_report_readonly.sql'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.search(new RegExp('(async )?function ' + n + '\\(')); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const re = new RegExp((app.match(/const _AURIX_FUNNEL_REMOTE = \/(.+)\/;/) || [])[1]);
console.log('AURIX-AUR002-FUNNEL\n');
const nuevos = ['import_open', 'import_template', 'import_parsed', 'import_done', 'import_err_big', 'import_err_xls', 'import_err_read', 'import_err_columns', 'import_err_empty', 'paywall_open', 'plan_month', 'plan_year', 'app_return'];
ok('1 · la lista cerrada admite los pasos nuevos', nuevos.every(s => re.test(s)), nuevos.filter(s => !re.test(s)).join(','));
ok('2 · los pasos anteriores siguen admitidos', ['onboarding_completed', 'first_intel_shown', 'welcome_offer_cta'].every(s => re.test(s)));
ok('3 · sigue rechazando pasos ajenos y nombres con datos', ['tab_market', 'plan_lifetime', 'import_err_', 'paywall_open_x', 'app_return_u1', 'install_shown_ios'].every(s => !re.test(s)));
ok('4 · paywall_open sale de openAurixPremiumModal (un solo sitio)', /_aurixRecordFunnelStep\('paywall_open'\)/.test(fnSrc('openAurixPremiumModal')) && (app.match(/'paywall_open'/g) || []).length === 1);
ok('5 · el plan elegido se registra junto al clic de compra', /log\('checkout_click'[\s\S]{0,200}_aurixRecordFunnelStep\(iv === 'month' \? 'plan_month' : 'plan_year'\)/.test(app));
// A100-02 · el archivo leído sigue en _impContinue (varias cuentas): los errores por tipo viven entre las dos.
const hf = fnSrc('_impHandleFile') + '\n' + fnSrc('_impContinue');
ok('6 · errores de importación por tipo (tamaño, xls, lectura, columnas, vacío)', ['import_err_big', 'import_err_xls', 'import_err_read', 'import_err_columns', 'import_err_empty'].every(s => hf.includes("'" + s + "'")));
ok('7 · la vuelta a la app es un evento por cuenta y día', /aurix_app_return_[\s\S]{0,200}localStorage\.getItem\(K\) !== day[\s\S]{0,160}'app_return'/.test(app));
ok('8 · no se duplica lo que el servidor ya sabe (la única señal de Checkout del cliente es la redirección)', !/_aurixRecordFunnelStep\('(first_position|checkout_(?!redirect')[a-z]+|trial_[a-z]+|signup_[a-z]+)'\)/.test(app) && re.test('checkout_redirect') && !re.test('checkout_completed'));
ok('8b · checkout_redirect se registra justo antes de salir a Stripe, con margen para enviarse', /_aurixRecordFunnelStep\('checkout_redirect'\); await new Promise\(res => setTimeout\(res, 300\)\);[^\n]*\n\s*window\.location\.assign\(j\.url\);/.test(app));
ok('9 · SQL del embudo: sólo SELECT, sin correos ni ids en la salida y sin cuentas internas',
  !/\b(insert|update|delete|drop|alter|create|grant|truncate)\b/i.test(sql.replace(/--.*$/gm, '')) && !/select[^;]*\bemail\b/i.test(sql.replace(/--.*$/gm, '')) && /reason in \('founder', ?'qa'\)/.test(sql));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

'use strict';
// AURIX-WELCOME-OFFER-harness — v882 (decisión del founder: 30 días, oferta de bienvenida)
// CONTRATO: la oferta sólo existe si la prueba está ENCENDIDA en el catálogo (trial_days > 0), para quien
// nunca fue cliente ni tiene acceso, una vez por cuenta, en el momento de leer su primer análisis o al pedir
// el análisis completo; con trial_days = 0 todo queda exactamente como antes.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const mem = {};
const cx = { Math, Number, String, JSON, st: { customer: false, entLoaded: true, premium: false, granted: false },
  localStorage: { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } } };
vm.createContext(cx);
vm.runInContext(`
  const _WO_KEY = 'aurix_welcome_offer_v1'; let _aurixActiveUserId = 'u1'; let currentUser = { id: 'u1' };
  let _aurixBillingPrices = { loaded: true, rows: [] };
  let _aurixTrialSrv = { loaded: true, loading: false, eligible: true, days: 30, uid: 'u1' };
  function _aurixBillingPriceFor(i) { return (_aurixBillingPrices.rows || []).find(r => r.billing_interval === i) || null; }
  function _aurixBillingIsCustomer() { return st.customer; }
  function _aurixEntLoaded() { return st.entLoaded; }
  function hasFeature() { return st.premium; }
  function _aurixAccessGranted() { return st.granted; }
` + ['_aurixTrialFor', '_aurixWoUid', '_aurixWoSeen', '_aurixWoMarkSeen', 'aurixWelcomeOfferEligible'].map(fnSrc).join('\n')
  + '; this.setRows = r => { _aurixBillingPrices = { loaded: true, rows: r }; _aurixTrialSrv = { loaded: true, loading: false, eligible: r.some(x => x.trial_days > 0), days: (r[0] || {}).trial_days || 0, uid: "u1" }; }; this.srv = v => { _aurixTrialSrv = Object.assign({}, _aurixTrialSrv, v); };', cx);
const G = n => vm.runInContext(n, cx);
const Y = d => [{ billing_interval: 'year', amount_cents: 5999, currency: 'EUR', trial_days: d }, { billing_interval: 'month', amount_cents: 799, currency: 'EUR', trial_days: d }];

console.log('AURIX-WELCOME-OFFER\n');
cx.setRows(Y(0));
ok('1 · prueba APAGADA (0 días): no hay oferta', G('aurixWelcomeOfferEligible')() === null && G('_aurixTrialFor')(Y(0)[0]) === 0);
cx.setRows(Y(30));
const e = G('aurixWelcomeOfferEligible')();
ok('2 · prueba de 30 días y cliente nuevo Free: oferta de 30 días', e && e.days === 30);
G('this.srv')({ eligible: false });
ok('3 · si el SERVIDOR dice que esta cuenta ya no puede (tuvo suscripción, canceló…), no se promete nada', G('aurixWelcomeOfferEligible')() === null);
G('this.srv')({ eligible: true, uid: 'otro' });
ok('3b · respuesta de otra cuenta (dispositivo compartido): no vale', G('aurixWelcomeOfferEligible')() === null);
G('this.srv')({ uid: 'u1' }); cx.st.premium = true;
ok('4 · un Premium no la ve', G('aurixWelcomeOfferEligible')() === null);
cx.st.premium = false; cx.st.granted = true;
ok('5 · con acceso concedido (fundador/QA) no la ve', G('aurixWelcomeOfferEligible')() === null);
cx.st.granted = false; cx.st.entLoaded = false;
ok('6 · sin saber aún su plan, nada', G('aurixWelcomeOfferEligible')() === null);
cx.st.entLoaded = true;
ok('7 · una vez por cuenta', G('_aurixWoSeen')() === false && (G('_aurixWoMarkSeen')(), G('_aurixWoSeen')() === true));
const show = fnSrc('aurixShowWelcomeOffer');
ok('8 · se muestra sólo si es elegible y no vista; se marca vista ANTES de pintar', /const el = aurixWelcomeOfferEligible\(\);\s*if \(!el \|\| _aurixWoSeen\(\)\) return false;\s*_aurixWoMarkSeen\(\);/.test(show));
ok('9 · el botón de la oferta abre la pantalla de planes (el checkout decide la prueba)', /openUpgradeIntent\(\{ featureKey: 'intelligence\.full', source: 'welcome-offer' \}\)/.test(app));
ok('10 · momentos: ~8 s leyendo su análisis o al pulsar «Ver el análisis completo»', /const _WO_READ_MS = 8000;/.test(app) && /closest\('\[data-premium-source="intelligence-preview"\]'\);\s*if \(!b \|\| _aurixWoSeen\(\) \|\| !aurixWelcomeOfferEligible\(\)\) return;/.test(app));
ok('11 · lo legal, breve y fiel a lo que se cobra: importe y periodicidad reales primero (el mensual sólo como equivalencia), renovación y aviso (es/en)',
  /wo_legal:\s*\(d, pm, py\) => `\$\{d\} días gratis\. Después, \$\{py\} al año \(equivale a \$\{pm\} al mes\), renovación automática\. Te avisamos antes\.`/.test(app)
  && /wo_legal:\s*\(d, pm, py\) => `\$\{d\} days free\. Then \$\{py\} a year \(\$\{pm\} a month equivalent\), renewing automatically\. We remind you first\.`/.test(app)
  && /t\('wo_legal'\)\(d, pM, pY\)/.test(app) && /wo_reassure:\s*'Cancela cuando quieras, sin compromiso'/.test(app));
ok('12 · sin urgencia ni prueba social inventadas', !/wo_[a-z_]+:\s*[^\n]*(solo hoy|últimas plazas|miles de|only today|thousands)/i.test(app));
ok('13 · v890 (auditoría 07-12, re-decide la v882 por orden del founder): la pantalla de planes pone la prueba DELANTE sólo si el SERVIDOR la confirma — «0 € hoy», «Empezar mis N días gratis», aviso tranquilo de tarjeta; sin confirmación, los precios de siempre',
  (() => { const pc = app.slice(app.indexOf('function _pwTrialDays('), app.indexOf('function _buildHtml('));
    return /if \(typeof _aurixTrialSrv === 'undefined' \|\| !_aurixTrialSrv\.loaded \|\| !_aurixTrialSrv\.eligible\) return 0;/.test(pc)
      && /t\('pw_trial_cta'\)\(trial\)/.test(pc) && /t\('pw_trial_today'\)\(_aurixBillingMoney\(0, row\.currency\)\)/.test(pc)
      && /pw_trial_micro:       'Te pedimos la tarjeta para que no se corte tu acceso al terminar\. Hoy no se cobra nada/.test(app); })());
ok('14 · «Ver todo lo que incluye Premium» (bajo la muestra, sobre el titular) abre una pantalla SUPERPUESTA (no agranda la tarjeta), con su propio botón de activar',
  /<button type="button" class="wo-more-btn" data-wo="more"/.test(app) && /<section class="wo-panel" id="woPanel"[^>]*hidden>/.test(app)
  && /\.wo-panel \{ position: absolute; inset: 0;/.test(fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8'))
  && /<section class="wo-panel"[\s\S]{0,900}data-wo="cta"/.test(app)
  // Decisión del founder: el enlace va bajo la muestra de su cartera y encima de «Esto es solo el principio».
  && app.indexOf('class="wo-more-btn"') > app.indexOf('<figure class="wo-fact">') && app.indexOf('class="wo-more-btn"') < app.indexOf('<div class="wo-head">'));
ok('15 · sólo funciones Premium (las aportaciones periódicas son gratis y no se venden aquí)', !/wo_f[k]?\d:[^\n]*(aportaci|contribution)/i.test(app));
{ // 16 — Membresía dice que está en prueba, cuántos días quedan y cuándo será el primer cobro
  const sp = fnSrc('_settingsPopulate');
  ok('16 · en prueba: Membresía dice los días que quedan y la fecha del primer cobro (sólo con fecha fiable)',
    /_aurixEnt\.status === 'trialing' && _aurixEnt\.validUntil/.test(sp) && /tEnd > Date\.now\(\)/.test(sp) && /t\('settingsPlanTrial'\)\(left, day\)/.test(sp)
    && /settingsPlanTrial:\s*\(n, d\) => `Estás en tu prueba gratuita: [^`]*Si no cancelas, el primer cobro será/.test(app) && /settingsPlanTrial:\s*\(n, d\) => `You are on your free trial/.test(app));
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);

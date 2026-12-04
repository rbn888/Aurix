'use strict';
// AURIX-FUNNEL-REMOTE-harness — v882
// CONTRATO: los pasos del embudo de compra (lista cerrada) se envían a `funnel_events`; nada más. Sin sesión
// no se envía; si la tabla no existe o falla, se calla el resto de la sesión. La SQL deja RLS de sólo
// inserción propia y revoca SELECT a anon/authenticated (default privileges del proyecto).
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const sql = fs.readFileSync(path.join(__dirname, '..', 'db', 'funnel_events_1.sql'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const sent = [];
const cx = { sent, mode: 'ok' };
vm.createContext(cx);
const re = (app.match(/const _AURIX_FUNNEL_REMOTE = (\/[^\n]+\/);/) || [])[1];
vm.runInContext(`const _AURIX_FUNNEL_REMOTE = ${re}; let _aurixFunnelRemoteOff = false; let currentUser = { id: 'u1' };
  const supabaseClient = { from: () => ({ insert: (row) => { sent.push(row.step); return Promise.resolve(mode === 'ok' ? {} : { error: { code: 'PGRST205' } }); } }) };
  ${fnSrc('_aurixFunnelRemote')}; this.off = () => _aurixFunnelRemoteOff; this.noUser = () => { currentUser = null; };`, cx);
const F = s => vm.runInContext(`_aurixFunnelRemote(${JSON.stringify(s)})`, cx);
console.log('AURIX-FUNNEL-REMOTE\n');
(async () => {
  ['welcome_offer_shown_read', 'welcome_offer_cta', 'first_intel_shown', 'onboarding_completed', 'tab_market', 'random'].forEach(F);
  ok('1 · sólo los pasos del embudo de compra salen al servidor', sent.join(',') === 'welcome_offer_shown_read,welcome_offer_cta,first_intel_shown,onboarding_completed', sent.join(','));
  cx.mode = 'fail'; F('welcome_offer_more'); await new Promise(r => setTimeout(r, 0)); await new Promise(r => setTimeout(r, 0));
  const n = sent.length; F('welcome_offer_later');
  ok('2 · si la tabla no existe (o falla), se calla el resto de la sesión', vm.runInContext('this.off()', cx) === true && sent.length === n);
  ok('3 · se llama desde el registro local de pasos (no hay un segundo camino)', /_aurixFunnelRemote\(entry\.step\);/.test(fnSrc('_aurixRecordFunnelStep')));
  ok('4 · SQL: RLS activa, inserción sólo propia, sin SELECT para anon/authenticated y autoverificada',
    /enable row level security/.test(sql) && /for insert to authenticated\s*with check \(user_id = auth\.uid\(\)\)/.test(sql)
    && /revoke all on public\.funnel_events from anon, authenticated;/.test(sql) && /anon conserva SELECT/.test(sql) && /^begin;[\s\S]*^commit;/m.test(sql));
  ok('5 · SQL: sin datos personales (paso de lista cerrada + hora)', /check \(step ~ '\^\[a-z0-9_\]\{1,40\}\$'\)/.test(sql) && !/\b(email|full_name|display_name|amount|portfolio|value_usd)\b/i.test(sql.replace(/--.*$/gm, '')));
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exit(1);
})();

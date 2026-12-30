'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-FOUNDERS-EXPOSURE — el embudo completo del cartel Founders, medido sin molestar
// ════════════════════════════════════════════════════════════════════════════
// Ejecuta la función `track` REAL de founders-offer.js y comprueba que cada paso
// que escribe el cartel lo acepta la app (allowlist de app.js) y lo cuenta la
// lectura de Promociones (db/aurix_promotions_exposure_1.sql).
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0, fail = 0; const failed = [];
function ok(n, c, info) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; failed.push(n); console.log('  ✗ ' + n + (info ? '  →  ' + info : '')); } }

// SQL: la última versión de la lectura (exposure_2 añade la segunda puerta; exposure_1 sigue siendo su rollback).
const OFFER = read('founders-offer.js'), APP = read('app.js'), SQL = read('db/aurix_promotions_exposure_2.sql'), SQL1 = read('db/aurix_promotions_exposure_1.sql');
function fn(src, name) { const i = src.indexOf('function ' + name + '('); let k = src.indexOf('{', i), d = 0;
  for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) { k++; break; } } } return src.slice(i, k); }

console.log('\nA · una nota por visita, nunca molesta');
{
  const store = {}, sent = [];
  const sb = { sessionStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = String(v); } },
    _aurixActiveUserId: 'u1', _aurixRecordFunnelStep: s => sent.push(s) };
  vm.createContext(sb); vm.runInContext(fn(OFFER, 'track'), sb);
  vm.runInContext("track('founders_cover_shown'); track('founders_cover_shown'); track('founders_cover_open')", sb);
  ok('A.1 el mismo paso dos veces en la visita ⇒ una sola nota', sent.filter(s => s === 'founders_cover_shown').length === 1 && sent.includes('founders_cover_open'));
  sb._aurixActiveUserId = 'u2'; vm.runInContext("track('founders_cover_shown')", sb);
  ok('A.2 otra cuenta en el mismo dispositivo cuenta aparte', sent.filter(s => s === 'founders_cover_shown').length === 2);
  const sb2 = { sessionStorage: { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); } },
    _aurixRecordFunnelStep() { throw new Error('sin red'); } };
  vm.createContext(sb2); vm.runInContext(fn(OFFER, 'track'), sb2);
  let threw = false; try { vm.runInContext("track('founders_eligible')", sb2); } catch (e) { threw = true; }
  ok('A.3 almacenamiento bloqueado o sin red ⇒ se calla, no rompe el cartel', !threw);
  const sb3 = { sessionStorage: { getItem: () => null, setItem() {} } };
  vm.createContext(sb3); vm.runInContext(fn(OFFER, 'track'), sb3);
  threw = false; try { vm.runInContext("track('founders_eligible')", sb3); } catch (e) { threw = true; }
  ok('A.4 sin la función del embudo (app antigua) ⇒ tampoco rompe', !threw);
}

console.log('\nB · cada paso escrito se acepta y se cuenta');
{
  const steps = [...new Set([...OFFER.matchAll(/track\('(founders_[a-z_]+)'\)|'(founders_[a-z_]+)'/g)].map(m => m[1] || m[2]))];
  const allow = new RegExp(APP.match(/const _AURIX_FUNNEL_REMOTE = \/(.+)\/;/)[1]);
  ok('B.1 el cartel escribe doce pasos (nueve + la segunda puerta)', steps.length === 12, steps.join(','));
  ok('B.2 la app los acepta todos (allowlist de app.js)', steps.every(s => allow.test(s)), steps.filter(s => !allow.test(s)).join(','));
  ok('B.3 todos caben en el recorte de 32 caracteres del embudo', steps.every(s => s.length <= 32));
  ok('B.4 la lectura de Promociones cuenta todos los pasos', steps.every(s => SQL.includes(`'${s}'`)), steps.filter(s => !SQL.includes(`'${s}'`)).join(','));
  ok('B.5 la allowlist no acepta pasos inventados', !allow.test('founders_x') && !allow.test('founders_cover_shownx'));
}

console.log('\nC · lo que ve la persona no cambia');
{
  ok('C.1 se apunta por qué no se enseña (cierre previo o bienvenida de la app)', /track\('founders_skip_dismissed'\)/.test(OFFER) && /track\('founders_skip_app_welcome'\)/.test(OFFER));
  ok('C.2 la elegibilidad se apunta solo con la oferta disponible', /if \(st === 'not_shown' \|\| st === 'open'\) track\('founders_eligible'\)/.test(OFFER));
  ok('C.3 ninguna nota lleva datos de la persona: solo el nombre del paso', !/track\([^')]*\+/.test(OFFER));
  // La versión del cartel sólo sube: «nueva» = 8 o más (fijarla a 8 rompía cualquier cambio posterior de texto).
  ok('C.4 index carga la versión nueva del cartel', (function (m) { return !!m && +m[1] >= 8; })(read('index.html').match(/founders-offer\.js\?v=(\d+)/)));
  ok('C.5 la portada se abre sola como mucho dos veces, con días de separación; después, solo la puerta discreta', /var AUTO_MAX = 2, AUTO_GAP = 3 \* 864e5;/.test(OFFER) && /else if \(autoAllowed\(\)\) \{ autoCount\(\); show\('welcome'\); \}/.test(OFFER) && /track\('founders_skip_quiet'\)/.test(OFFER));
  ok('C.6 la puerta no lleva reloj y solo aparece con la oferta sin empezar', /function showDoor\(\) \{\n    if \(!S\.state \|\| S\.state\.state !== 'not_shown'\) return;/.test(OFFER));
}

console.log('\nD · SQL');
{
  const RB = read('db/aurix_promotions_exposure_1_rollback.sql'), CE = read('db/aurix_promotions_exposure_1_certification.sql');
  ok('D.0 exposure_2 solo añade tres campos a exposure_1', SQL.replace(/^[\s\S]*?begin;/, '').replace(/\n *-- aurix_promotions_exposure_2[^\n]*\n( *'(skippedQuiet|doorShown|doorOpened)'[^\n]*\n)+/, '\n').replace("'founders_skip_app_welcome'),", "'founders_skip_app_welcome'))),") === SQL1.replace(/^[\s\S]*?begin;/, '').replace("'founders_skip_app_welcome'))),", "'founders_skip_app_welcome'))),"));
  ok('D.1 sin cuentas internas y personas distintas', /reason in \('founder', 'qa'\)/.test(SQL) && /count\(distinct user_id\)/.test(SQL));
  ok('D.2 sin pasos registrados: «no medido» (null), no cero', /'measuredSince', \(select academy\.iso\(min\(created_at\)\) from f\)/.test(SQL));
  ok('D.3 sigue siendo solo de service_role', /grant execute on function public\.aurix_promotions_read\(text\) to service_role/.test(SQL) && !/to (anon|authenticated)/.test(SQL));
  ok('D.4 rollback a la definición anterior y certificación de 6 escenarios', /CREATE OR REPLACE FUNCTION public\.aurix_promotions_read/.test(RB) && !/exposure'/.test(RB) && (CE.match(/'PASS'\)/g) || []).length === 6);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log('FALLARON: ' + failed.join(' | ')); process.exit(1); }

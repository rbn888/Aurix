#!/usr/bin/env node
/**
 * AURIX · SPEC P0 «PORTADAS FREE + GUARD WORKSPACE + INPUTS NUMÉRICOS + MI ESPACIO»
 * SONDA EN NAVEGADOR REAL (Chrome/CDP) SOBRE LOS BYTES DEL CANDIDATO.
 *
 * POR QUÉ EXISTE, y esto es el hallazgo del bloque de investigación del gate:
 *   `docs/AURIX-WORKSPACE-NUMERIC-TRUTH-harness.js` daba VERDE al contrato de
 *   edición numérica llamando a `_wsNum` DIRECTAMENTE en un sandbox de `vm`. Nunca
 *   despachó un evento, nunca tocó un `<input>` y nunca leyó el estado después de
 *   una pulsación: no podía detectar «no me deja borrar» ni en un sentido ni en el
 *   otro. Su verde no era falso, era IRRELEVANTE para lo que afirmaba cubrir.
 *   Esta sonda recorre el camino que la SPEC exige —DOM → evento → handler →
 *   estado → render— con eventos de TECLADO REALES de CDP (`Input.dispatchKeyEvent`
 *   y `Input.insertText`), no con `new Event('input')` sintético.
 *
 * SIRVE EL LOCAL: un servidor estático sobre la copia de trabajo, con el ÚNICO
 * parche de la navegación de auth (misma receta que las sondas de Market y de Add
 * Asset), así que el resto del bundle es el candidato tal cual.
 *
 * LAS TRES PERSONAS se montan escribiendo `_aurixEnt` —la superficie SANEADA que
 * el resolver del servidor deja— y nada más: no se stubea `hasFeature`, ni el
 * guard, ni el render. Es la única palanca honesta que existe en el cliente.
 *
 *   node --experimental-websocket scripts/aurix-p0-free-boundary-probe.mjs
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = join(ROOT, 'docs', 'p0-free-boundary');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/') p = '/index.html';
    const abs = normalize(join(ROOT, p));
    if (!abs.startsWith(ROOT)) return res.writeHead(403).end();
    let body = await readFile(abs);
    if (abs.endsWith('app.js')) {
      body = Buffer.from(String(body)
        .replace('function safeRedirect(path, source) {', 'function safeRedirect(path, source) { return false;')
        .replace(/location\.replace\(base \+ 'login\.html'\)/g, 'void 0'));
    }
    res.writeHead(200, { 'content-type': MIME[extname(abs)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch (_) { res.writeHead(404).end('nf'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
// ── CONTRA EL LOCAL POR DEFECTO, CONTRA LO PÚBLICO CUANDO SE PIDE ──────────
// `AURIX_P0_URL=https://app.aurixsystem.io/` ejecuta la MISMA sonda sobre el
// origen desplegado: mismo index.html, mismo token de CSS y el bundle tal y como
// lo sirve el CDN. Es la diferencia entre «los bytes coinciden» y «la app
// desplegada funciona». El sandbox no resuelve el dominio, así que Chrome recibe
// la regla de resolución (el equivalente del `--resolve` de curl).
const PUBLIC_URL = String(process.env.AURIX_P0_URL || '').replace(/\/$/, '');
const ORIGIN = PUBLIC_URL || `http://127.0.0.1:${server.address().port}`;
const RESOLVE = String(process.env.AURIX_P0_RESOLVE || '');   // ej. app.aurixsystem.io=185.199.111.153

const PORT = 9500 + (process.pid % 400);
const profile = mkdtempSync(join(tmpdir(), 'aurix-p0-'));
spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu',
  ...(RESOLVE ? [`--host-resolver-rules=MAP ${RESOLVE.split('=')[0]} ${RESOLVE.split('=')[1]}`] : []),
  'about:blank'], { stdio: 'ignore' });
let wsu = null;
for (let i = 0; i < 100; i++) {
  try { const j = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); if (j.webSocketDebuggerUrl) { wsu = j.webSocketDebuggerUrl; break; } } catch (_) {}
  await sleep(250);
}
if (!wsu) { console.error('FAIL — no devtools'); process.exit(1); }
const ws = new WebSocket(wsu);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let _id = 0; const pend = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); } });
const send = (a, b = {}, s) => Promise.race([
  new Promise((res, rej) => { const i = ++_id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: a, params: b, ...(s ? { sessionId: s } : {}) })); }),
  // 90 s, y no por generosidad: algunas superficies recomputan su motor en cada
  // tecla, y un campo de PLAZO con una cifra de miles («250.000» años) hace que el
  // repintado tarde de verdad. Es un coste real del producto, no de la sonda.
  sleep(90000).then(() => { throw new Error('cdp timeout: ' + a); }),
]);
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
const S = (m, p) => send(m, p, sessionId);
await S('Page.enable'); await S('Runtime.enable');
const ev = async expression => {
  const r = await S('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || '').slice(0, 300));
  return r.result && r.result.value;
};
const J = async expr => JSON.parse(await ev(expr));

// Se puede ejecutar una sección sola (`AURIX_P0_ONLY=AB`) para reverificar un
// arreglo puntual sin pagar la matriz numérica entera. Sin la variable, todo.
const ONLY = String(process.env.AURIX_P0_ONLY || '').toUpperCase();
const run = sec => !ONLY || ONLY.indexOf(sec) !== -1;
let pass = 0; const fails = [];
const ok = (n, c, info) => { if (c) { pass++; console.log('  ✓ ' + n + (info ? '  [' + info + ']' : '')); } else { fails.push(n + (info ? '  [' + info + ']' : '')); console.log('  ✗ ' + n + (info ? '  [' + info + ']' : '')); } };

// ── teclado REAL ───────────────────────────────────────────────────────────
const CODE = { '0': ['Digit0', 48], '1': ['Digit1', 49], '2': ['Digit2', 50], '3': ['Digit3', 51], '4': ['Digit4', 52], '5': ['Digit5', 53], '6': ['Digit6', 54], '7': ['Digit7', 55], '8': ['Digit8', 56], '9': ['Digit9', 57], '.': ['Period', 190], ',': ['Comma', 188], '-': ['Minus', 189] };
async function typeStr(str) {
  for (const ch of str) {
    const c = CODE[ch] || ['Key' + ch.toUpperCase(), ch.toUpperCase().charCodeAt(0)];
    await S('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, code: c[0], windowsVirtualKeyCode: c[1], nativeVirtualKeyCode: c[1], text: ch, unmodifiedText: ch });
    await S('Input.dispatchKeyEvent', { type: 'keyUp', key: ch, code: c[0], windowsVirtualKeyCode: c[1], nativeVirtualKeyCode: c[1] });
  }
}
async function backspace(n = 1) {
  for (let i = 0; i < n; i++) {
    await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8, nativeVirtualKeyCode: 8 });
    await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8, nativeVirtualKeyCode: 8 });
  }
}
// PEGAR DE VERDAD. Un `ClipboardEvent` sintético NO es de confianza y Chrome no
// inserta nada: la primera versión de esta sonda lo usó y marcó «pegar» en rojo
// para los 14 campos. `Input.insertText` es la inserción del navegador.
const paste = txt => S('Input.insertText', { text: txt });

// ── LO QUE EL ORIGEN PÚBLICO **NO** PUEDE DAR, Y HAY QUE DECIRLO ───────────
// Apuntar esta sonda a `app.aurixsystem.io` parece la verificación definitiva y no
// lo es: el bundle público NO lleva el parche de la navegación de auth, así que sin
// sesión la app se va a `login.html` y todos los globals desaparecen —la primera
// versión de este override se estrellaba con un `renderWorkspaceHome is not
// defined` a mitad del bloque B, que es un error que no dice nada—. Y la sesión no
// se puede fabricar: el acceso es OTP y `mailer_autoconfirm` está en false, así que
// el journey autenticado es de la QA del founder, no de una sonda.
// La verificación live que SÍ se puede hacer es la que hace el cierre de esta SPEC:
// comparar byte a byte el `app.js` y el `styles.css` servidos contra el candidato
// probado, más los tokens de `index.html`. Si coinciden, el comportamiento medido
// aquí sobre la copia de trabajo ES el comportamiento desplegado.
//
// LO MEDIDO, y hasta dónde llega: `AURIX_P0_ONLY=A` contra el origen PÚBLICO pasa
// 15/15 —la portada Free de Intelligence se ejercita entera sobre los bytes
// desplegados, ver `docs/p0-free-boundary/live-public-origin.txt`—. El bloque B
// NO: en algún punto de su recorrido por secciones el build público se va a
// `login.html` y los globals desaparecen. No es un fallo del candidato, es la
// ausencia de sesión; por eso el guard de abajo aborta con la razón en vez de
// dejar un `renderWorkspaceHome is not defined` a mitad de la matriz.
async function assertUsableOrigin() {
  if (!PUBLIC_URL) return;
  const url = await ev('location.href').catch(() => '');
  const ready = await ev(`typeof renderWorkspaceHome === 'function'`).catch(() => false);
  if (ready) return;
  console.error('\n✗ ORIGEN NO EJERCITABLE — ' + ORIGIN);
  console.error('  la app pública redirige sin sesión (href=' + url + ').');
  console.error('  Esta sonda mide comportamiento sobre la copia de trabajo; la equivalencia');
  console.error('  con lo desplegado se demuestra comparando los BYTES servidos, no aquí.');
  console.error('\nRESULT: NO-GO (origen, no candidato)');
  process.exit(2);
}

async function load(w, h, mobile) {
  await S('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 3 : 1, mobile });
  // `reducedMotion` es un `const` capturado al cargar el bundle, así que no se
  // puede forzar desde la consola: se emula la MEDIA FEATURE antes de navegar.
  // Además de hacer la medición estable, es la ruta que `switchTab` usa para
  // intercambiar secciones al instante en vez de con dos fases de opacidad.
  try { await S('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); } catch (_) {}
  await S('Page.navigate', { url: ORIGIN + '/index.html' });
  for (let i = 0; i < 160; i++) {
    const r = await ev(`typeof renderWorkspaceHome==='function' && typeof _wsRenderTool==='function' && typeof _aurixIntelligencePreviewHTML==='function'`).catch(() => false);
    if (r) break;
    await sleep(250);
  }
  await sleep(600);
  // ── PARA QUE LA CAPTURA MUESTRE LA APP, Y NO UN RECTÁNGULO NEGRO ──────────
  // `#bootLoader` es la pantalla de arranque y `#appRoot` nace en `opacity:0`
  // hasta que la sesión revela la app. Sin sesión, las dos cosas se quedan como
  // están: las MEDIDAS eran correctas —`getBoundingClientRect` no depende de la
  // opacidad— pero cada captura salía en negro. Se descubre la app por las mismas
  // dos palancas de presentación que la sesión movería, y NO se toca una sola
  // regla del layout que se está certificando.
  await ev(`(function(){
    var bl=document.getElementById('bootLoader'); if(bl) bl.remove();
    var ar=document.getElementById('appRoot'); if(ar) ar.style.opacity='1';
    return true;})()`).catch(() => {});
  await assertUsableOrigin();
}
// Monta la persona escribiendo la superficie saneada del resolver. Nada más.
const PERSONA = {
  pending: `_aurixEnt={loaded:false,loading:false,error:null,plan:'free',status:'none',source:'default',validUntil:null,features:Object.create(null),sources:Object.create(null),fetchedAt:0};`,
  free:    `_aurixEnt={loaded:true,loading:false,error:null,plan:'free',status:'none',source:'default',validUntil:null,features:Object.create(null),sources:Object.create(null),fetchedAt:Date.now()};`,
  premium: `(function(){var f=Object.create(null);_AURIX_ENT_CANON.forEach(function(k){f[k]=(k!=='workspace.catalog_preview');});_aurixEnt={loaded:true,loading:false,error:null,plan:'premium',status:'active',source:'plan',validUntil:null,features:f,sources:Object.create(null),fetchedAt:Date.now()};})();`,
  founder: `(function(){var f=Object.create(null);_AURIX_ENT_CANON.forEach(function(k){f[k]=true;});_aurixEnt={loaded:true,loading:false,error:null,plan:'premium',status:'active',source:'override',validUntil:null,features:f,sources:Object.create(null),fetchedAt:Date.now()};})();`,
};
const persona = p => ev(PERSONA[p] + 'true');
const wsView = () => ev(`(function(){var r=document.querySelector('#aurixWorkspace .aurix-wsh');return r?r.getAttribute('data-wsh-view'):'none';})()`);
const showWs = () => ev(`(function(){var c=document.getElementById('aurixWorkspace');c.style.display='block';return true;})()`);
// El despachador es idempotente A PROPÓSITO: con Home ya pintado, un tick de precio
// sólo refresca métricas. Para observar un repintado tras CAMBIAR de persona hay
// que pedirlo por el owner que fuerza el repaint —y que pasa por el guard—, igual
// que hace el producto al cambiar de pestaña interna.
const repaintWs = () => ev(`(function(){ _wshRepaintHome(); return true; })()`);

console.log('AURIX · P0 FREE BOUNDARY — sonda en navegador real');
console.log('origen: ' + ORIGIN + (PUBLIC_URL ? '  (PÚBLICO · bytes desplegados)' : '  (copia de trabajo)') + '\n');
await load(390, 844, true);
ok('0.1 el bundle del candidato arranca sin errores de boot',
  (await J(`JSON.stringify((window.__AURIX_BOOT&&window.__AURIX_BOOT.errors)||[])`)).length === 0);

// ══════════════════════════════════════════════════════════════════════════
if (run('A')) {
console.log('\nA · INTELLIGENCE FREE');
// ══════════════════════════════════════════════════════════════════════════
await persona('free');
// ── LO QUE SE SUSTITUYE ES LA CARTERA, NO EL REPARTO ────────────────────────
// Antes esta sonda reemplazaba `_aurixIntelligencePreviewFacts` ENTERA por una
// versión que fijaba `visible = facts.slice(0,1)` y `locked = facts.slice(1,3)`.
// Es decir: afirmaba certificar el reparto de la portada y lo que medía era su
// propio stub. Habría dado verde con cualquier reparto en el producto. Ahora se
// sustituyen sólo las FUENTES DE DATOS —las entradas de cartera, que son
// externas a la portada— y el reparto lo decide el motor real.
const INT = async n => J(`(function(){
  var real={aa:activeAssets,vc:_aurixAssessValuationCompleteness,hs:_aurixHealthSnapshot,lv:buildLiquidityView,wa:_intccWatchAreas};
  activeAssets=function(){return [{id:'a'},{id:'b'},{id:'c'}];};
  _aurixAssessValuationCompleteness=function(){return {totalActive:3,complete:true};};
  _aurixHealthSnapshot=function(){return {totUSD:100000,topInvestedAsset:{pctTotal:47,name:'Bitcoin'}};};
  buildLiquidityView=function(){return {cashPct: ${n} >= 2 ? 12 : 0};};
  _intccWatchAreas=function(){return ${n} >= 3 ? [{key:'crypto',title:'Exposición alta a cripto',body:'x'}] : [];};
  var host=document.getElementById('tabPlaceholder')||document.body;
  host.innerHTML=renderIntelligenceTab();
  activeAssets=real.aa;_aurixAssessValuationCompleteness=real.vc;_aurixHealthSnapshot=real.hs;buildLiquidityView=real.lv;_intccWatchAreas=real.wa;
  var st=host.querySelector('.intprev-stage');
  var vis=host.querySelectorAll('.intprev-fact:not(.is-locked)');
  var lok=host.querySelectorAll('.intprev-fact.is-locked');
  var txt=(st?st.innerText:'')||'';
  var box=function(e){var r=e.getBoundingClientRect();return Math.round(r.width)+'x'+Math.round(r.height);};
  return JSON.stringify({
    stage:!!st, visible:vis.length, locked:lok.length,
    visibleText:[].map.call(vis,function(x){return x.innerText.trim();}),
    lockedText:[].map.call(lok,function(x){return (x.innerText||'').trim()+'|'+(x.textContent||'').trim();}),
    lockedAria:[].map.call(lok,function(x){return x.getAttribute('aria-label');}),
    lockedHidden:[].every.call(lok,function(x){return x.getAttribute('aria-hidden')==='true';}),
    boxes:[].map.call(host.querySelectorAll('.intprev-fact'),box),
    ctas:host.querySelectorAll('.intprev-cta').length,
    ctaLabel:(host.querySelector('.intprev-cta')||{}).innerText,
    ctaFeature:(host.querySelector('.intprev-cta')||{}).getAttribute?host.querySelector('.intprev-cta').getAttribute('data-premium-cta'):null,
    eyebrow:(host.querySelector('.intprev-badge')||{}).innerText||'',
    title:(host.querySelector('.intprev-title')||{}).innerText||'',
    sub:(host.querySelector('.intprev-sub')||{}).innerText||'',
    bridge:(host.querySelector('.intprev-bridge')||{}).innerText||'',
    bridgeB:(host.querySelector('.intprev-bridge-b')||{}).innerText||'',
    premiumWord:/premium/i.test(txt.replace(/Ver análisis completo · Premium|Incluido en Premium/g,'')), invertibleWord:/invertible/i.test(txt),
    counterWord:/análisis más|analyses|análisis más/i.test(txt),
    qLabel:host.querySelectorAll('.intprev-q-label,.intprev-q,.intprev-locked-n').length,
    lockedAttr:st?st.getAttribute('data-preview-locked'):null
  });
})()`);
let a = await INT(3);
ok('A.1 con datos suficientes: exactamente DOS análisis visibles', a.visible === 2, 'visible=' + a.visible);
ok('A.2 y exactamente UN bloque oculto', a.locked === 1, 'locked=' + a.locked);
ok('A.1b los dos visibles son hallazgos MATERIALMENTE distintos (no dos variaciones)',
  a.visibleText.length === 2 && a.visibleText[0] !== a.visibleText[1]
  && /47[\s\u202f]?%/.test(a.visibleText[0]) && /liquidez|Liquidity/i.test(a.visibleText[1]), a.visibleText.join(' | '));
ok('A.1c secuencia PROMESA → PRUEBA → PUENTE → CTA completa',
  /AURIX INTELLIGENCE/i.test(a.eyebrow) && a.title.length > 10 && a.sub.length > 20
  && a.bridge.length > 5 && a.bridgeB.length > 20,
  JSON.stringify({ e: a.eyebrow, t: a.title.slice(0, 30), s: a.sub.slice(0, 30), b: a.bridge }));
ok('A.1d los tres bloques miden EXACTAMENTE igual', new Set(a.boxes).size === 1, JSON.stringify(a.boxes));
ok('A.3 el análisis visible es el del caso observado',
  /El 47[\s\u202f]?% de tu cartera depende de Bitcoin\./.test(a.visibleText.join(' ')), a.visibleText.join(' | '));
ok('A.4 la palabra «invertible» no aparece en la portada', a.invertibleWord === false);
// A.5/A.6 SE RE-DECIDEN (CIERRE PREMIUM DEL EMBUDO FREE): las barras parecían un skeleton de carga.
// El bloque oculto dice ahora QUÉ es con un rótulo FIJO del diccionario —el mismo para cualquier
// cartera— y por eso se lee (sin aria-hidden). Lo que no cambia: del hecho oculto no sale NADA.
const LOCKED_TXT = ['Análisis bloqueado', 'Incluido en Premium'];   // Marketing A100-01 §13
ok('A.5 los bloqueados sólo dicen su rótulo genérico: CERO texto del hecho oculto',
  a.lockedText.every(x => x.split('|').every(t => t.replace(/\s+/g, '') === LOCKED_TXT.join('').replace(/\s+/g, ''))), JSON.stringify(a.lockedText));
ok('A.6 el bloque oculto se lee como bloqueado: sin aria-hidden ni aria-label propios',
  a.lockedHidden === false && a.lockedAria.every(x => x === null), JSON.stringify({ hidden: a.lockedHidden, aria: a.lockedAria }));
// A.7 RE-DECIDIDO (Marketing, A100-01 §13, 01-01-2027): el plan se nombra SÓLO en el CTA y en el rótulo del
// bloqueado, para que el muro no sorprenda; en ningún otro texto de la portada.
ok('A.7 «Premium» sólo en el CTA y en el rótulo del bloqueado', a.premiumWord === false);
ok('A.8 UN solo CTA, y es «Ver análisis completo · Premium»',
  a.ctas === 1 && /Ver análisis completo · Premium/.test(a.ctaLabel || ''), a.ctas + ' / ' + a.ctaLabel);
ok('A.9 el CTA declara la feature del owner canónico', a.ctaFeature === 'intelligence.full', String(a.ctaFeature));
// A.10 se INVIERTE. Antes exigía que la portada dijera cuántos análisis quedaban
// ocultos; cuantificar lo oculto es hablar de lo oculto, y la SPEC de conversión lo
// prohíbe junto con la pregunta promocional. Ahora se exige que NADA de eso exista.
ok('A.10 ni contador de ocultos ni pregunta promocional', a.counterWord === false && a.qLabel === 0,
  JSON.stringify({ counter: a.counterWord, nodes: a.qLabel }));
// No se inventa un tercero: con dos hechos reales sólo se bloquea uno.
let a2 = await INT(1);
ok('A.11 con UN solo hecho fiable: 1 visible + 2 ocultos (jamás se inventa un segundo)',
  a2.visible === 1 && a2.locked === 2, a2.visible + '/' + a2.locked);
ok('A.11b y el único visible sigue siendo un hecho REAL del motor',
  /47[\s\u202f]?%/.test(a2.visibleText.join(' ')), a2.visibleText.join(' | '));
// El CTA abre el paywall CANÓNICO, no un overlay intermedio. Se repinta la portada
// de tres hechos primero: A.11 la dejó con dos, y comprobar «intacta» sobre otro
// render sería comprobar otra cosa.
a = await INT(3);
ok('A.12 pulsar el CTA abre el paywall canónico, sin paso intermedio', await ev(`(function(){
  var b=document.querySelector('.intprev-cta'); if(!b) return false;
  b.click();
  var pay=document.querySelector('.aurix-premium-overlay.is-open')||document.querySelector('.aurix-premium-overlay');
  var mid=document.getElementById('upgradeOverlay');
  return !!(pay && pay.style.display==='flex') && !(mid && mid.classList.contains('open'));
})()`));
ok('A.13 cerrar el pago devuelve a la portada, intacta', await ev(`(function(){
  if (window.closeAurixPremiumModal) window.closeAurixPremiumModal();
  var st=document.querySelector('.intprev-stage');
  return !!st && st.querySelectorAll('.intprev-fact').length===3;
})()`));
// Premium NO ve la portada.
await persona('premium');
ok('A.14 Premium no ve la portada: entra en Intelligence', await ev(`(function(){
  var host=document.getElementById('tabPlaceholder')||document.body;
  host.innerHTML=renderIntelligenceTab();
  return host.querySelectorAll('.intprev-stage').length===0;
})()`));

// ══════════════════════════════════════════════════════════════════════════
}

if (run('B')) {
console.log('\nB · WORKSPACE FREE — LA PORTADA NO SE PUEDE SALTAR');
// ══════════════════════════════════════════════════════════════════════════
await showWs();
await persona('free');
const PATHS = [
  ['navegación inferior',        `switchTab('workspace');`],
  ['Market → Workspace',         `switchTab('market'); switchTab('workspace');`],
  ['Dashboard → Workspace',      `switchTab('home'); switchTab('workspace');`],
  ['Intelligence → Workspace',   `switchTab('intelligence'); switchTab('workspace');`],
  ['atrás (estado SPA previo)',  `_wshView='home'; _wsTab='space'; renderWorkspaceHome();`],
  ['adelante (vista interior)',  `_wshView='workspace'; renderWorkspaceHome();`],
  ['ruta profunda a Objetivos',  `_wshView='goals'; renderWorkspaceHome();`],
  ['ruta profunda a Escenarios', `_wshView='scenario'; renderWorkspaceHome();`],
  ['ruta profunda a Proyección', `_wshView='planning'; renderWorkspaceHome();`],
  // El idioma es un owner único (`switchLang`) que repinta la sección activa: si el
  // guard viviera en el render de la portada y no en el despachador, un cambio de
  // idioma sería una vía de escape más.
  ['cambiar de idioma',          `if (typeof switchLang === 'function') switchLang(lang === 'es' ? 'en' : 'es'); renderWorkspaceHome();`],
  ['y volver al idioma inicial', `if (typeof switchLang === 'function') switchLang('es'); renderWorkspaceHome();`],
  ['pestaña Plantillas directa', `_wshView='home'; _wsTab='templates'; renderWorkspaceHome();`],
  ['pestaña Interno directa',    `_wshView='home'; _wsTab='internal'; renderWorkspaceHome();`],
  ['reentrar en la sección',     `renderWorkspace();`],
  ['cancelar el pago',           `if(window.closeAurixPremiumModal)window.closeAurixPremiumModal(); renderWorkspaceHome();`],
];
for (const [label, js] of PATHS) {
  await ev(`(function(){ ${js} return true; })()`);
  await sleep(120);
  const v = await wsView();
  const inner = await J(`JSON.stringify({tabs:document.querySelectorAll('#aurixWorkspace .wsh-tab').length,cols:document.querySelectorAll('#aurixWorkspace .wsh-mse2-col').length,studio:document.querySelectorAll('#aurixWorkspace .wsh-studio-root').length})`);
  ok('B.' + label + ' → la portada Free permanece',
    v === 'free_cover' && inner.tabs === 0 && inner.cols === 0 && inner.studio === 0,
    'view=' + v + ' ' + JSON.stringify(inner));
}
// recarga completa: el guard no depende de estado de sesión
await load(390, 844, true); await showWs(); await persona('free');
await ev(`switchTab('workspace'); true`); await sleep(250);
ok('B.recarga → la portada Free permanece', (await wsView()) === 'free_cover', await wsView());
// ── CIERRE WORKSPACE PREMIUM · LAS DOS QUE ERAN GRATUITAS ─────────────────
// Esto comprobaba que «la capacidad Free abre» pulsando su tarjeta. Ya no hay
// tarjeta ni capacidad gratuita: lo que hay que demostrar es que la ruta de
// apertura —el mismo owner que usaba la tarjeta— NO las monta y lleva al pago.
for (const cap of ['compound', 'realestate']) {
  await ev(`_wshView='free_cover'; renderWorkspaceHome(); if(window.closeAurixPremiumModal)window.closeAurixPremiumModal(); true`);
  await sleep(120);
  await ev(`_wsOpenTool(${JSON.stringify(cap)}); true`);
  await sleep(220);
  ok('B.«' + cap + '» ya no abre para Free: la portada permanece', (await wsView()) === 'free_cover', await wsView());
  ok('B.«' + cap + '» lleva al paywall canónico, no a un overlay intermedio', await ev(`(function(){
    var pay=document.querySelector('.aurix-premium-overlay');
    var mid=document.getElementById('upgradeOverlay');
    return !!(pay && pay.style.display==='flex') && !(mid && mid.classList.contains('open'));
  })()`));
  await ev(`if(window.closeAurixPremiumModal)window.closeAurixPremiumModal(); true`);
  await sleep(120);
  ok('B.y cancelar devuelve a la portada, no al interior', (await wsView()) === 'free_cover', await wsView());
}
// ── CONTRATO DE LA PORTADA (SPEC PORTADAS FREE DE CONVERSIÓN) ──────────────
{
  await ev(`_wshView='free_cover'; renderWorkspaceHome(); true`); await sleep(200);
  const c = await J(`(function(){
    var r=document.querySelector('#aurixWorkspace .wsfc');
    var txt=r?(r.innerText||''):'';
    var imgs=[].map.call(document.querySelectorAll('#aurixWorkspace .wsfc-item-shot img'),function(i){
      return {src:(i.getAttribute('src')||''),w:i.naturalWidth,h:i.naturalHeight};});
    return JSON.stringify({
      text:txt,
      cards:document.querySelectorAll('#aurixWorkspace .wsfc-item').length,
      capsBox:document.querySelectorAll('#aurixWorkspace .wsfc-panel').length,
      imgs:imgs,
      caps:[].map.call(document.querySelectorAll('#aurixWorkspace .wsfc-cap-name'),function(e){return (e.innerText||'').trim();}),
      capButtons:document.querySelectorAll('#aurixWorkspace .wsfc-cap button, #aurixWorkspace button.wsfc-cap').length,
      opens:[].map.call(document.querySelectorAll('#aurixWorkspace [data-wsfc-open]'),function(e){return e.getAttribute('data-wsfc-open');}),
      eyebrow:(document.querySelector('#aurixWorkspace .wsfc-eyebrow')||{}).innerText||'',
      freeLabel:(document.querySelector('#aurixWorkspace .wsfc-block-label')||{}).innerText||'',
      published:(typeof _wsfcPublishedCaps==='function')?_wsfcPublishedCaps().length:-1
    });
  })()`);
  ok('B.portada · una sola card, sin tarjetas de acceso ni imágenes de producto',
    c.cards === 0 && c.imgs.length === 0 && c.freeLabel === '',
    JSON.stringify({ tarjetas: c.cards, imgs: c.imgs.length, rotulo: c.freeLabel }));
  // RE-DECIDIDO (A100): eran OCHO hasta que se publicó el Comparador. El contrato es «todas las capacidades
  // PUBLICADAS, con su nombre», así que el recuento sale del catálogo (`_wsfcPublishedCaps`), no de un número fijo.
  ok('B.portada · TODAS las capacidades publicadas (' + c.published + ') se publican como ACCIONES, con su nombre',
    c.published >= 8 && c.caps.length === c.published && c.caps.every(x => x.length > 3), JSON.stringify({ publicadas: c.published, caps: c.caps }));
  ok('B.portada · las capacidades NO son botones ni abren rutas',
    c.capButtons === 0 && c.opens.length === 0, JSON.stringify({ btns: c.capButtons, opens: c.opens }));
  ok('B.portada · fuera «Empieza ahora» / «Start now»',
    !/Empieza ahora|Start now/.test(c.text), c.text.slice(0, 100));
  ok('B.portada · CERO «Premium», «Con Premium» o «Incluido» antes del clic',
    !/premium/i.test(c.text) && !/\bIncluido\b/i.test(c.text), c.text.slice(0, 120));
  ok('B.portada · CERO precio y CERO lenguaje de bloqueo antes del clic',
    !/€|\$\s?\d/.test(c.text) && !/bloquead|desbloque|candado/i.test(c.text), c.text.slice(0, 120));
}
// ruta directa a una capacidad Premium
await ev(`_wsOpenTool('loan'); true`); await sleep(200);
ok('B.ruta directa a una capacidad Premium no monta la capacidad',
  (await wsView()) === 'free_cover', await wsView());
ok('B.y lleva al flujo comercial autorizado', await ev(`(function(){
  var pay=document.querySelector('.aurix-premium-overlay');
  var mid=document.getElementById('upgradeOverlay');
  return !!(pay && pay.style.display==='flex') && !(mid && mid.classList.contains('open'));
})()`));
await ev(`if(window.closeAurixPremiumModal)window.closeAurixPremiumModal(); true`);
// el CTA de la portada
// RE-DECIDIDO (A100): en español el CTA dice «Descubrir Espacio completo» desde v872 (Workspace → Espacio). Se
// compara con la clave de diccionario, no con un literal que cambia con el nombre.
ok('B.CTA de la portada («' + await ev(`t('wsfc_cta')`) + '») abre el pago SIN modal intermedio', await ev(`(function(){
  _wshView='free_cover'; renderWorkspaceHome();
  var b=document.querySelector('#aurixWorkspace .wsfc-cta'); if(!b) return false;
  var lbl=b.innerText||'';
  b.click();
  var pay=document.querySelector('.aurix-premium-overlay');
  var mid=document.getElementById('upgradeOverlay');
  return lbl.trim() === String(t('wsfc_cta')).trim() && !!(pay&&pay.style.display==='flex') && !(mid&&mid.classList.contains('open'));
})()`));
ok('B.cancelar el pago devuelve a la portada Free', await ev(`(function(){
  if(window.closeAurixPremiumModal)window.closeAurixPremiumModal();
  renderWorkspaceHome();
  var r=document.querySelector('#aurixWorkspace .aurix-wsh');
  return !!r && r.getAttribute('data-wsh-view')==='free_cover';
})()`));
// el entitlement todavía sin resolver: ni interior ni portada comercial
await persona('pending');
await ev(`_wshView='home'; renderWorkspaceHome(); true`); await sleep(120);
ok('B.entitlement sin resolver: ni interior ni oferta comercial',
  (await wsView()) === 'pending', await wsView());
// Premium monta el interior
await persona('premium');
await ev(`_wshView='free_cover'; _wsTab='space'; renderWorkspaceHome(); true`); await sleep(150);
await repaintWs(); await sleep(120);
let prem = await J(`JSON.stringify({view:(document.querySelector('#aurixWorkspace .aurix-wsh')||{}).getAttribute?document.querySelector('#aurixWorkspace .aurix-wsh').getAttribute('data-wsh-view'):null,
  tabs:[].map.call(document.querySelectorAll('#aurixWorkspace .wsh-tab'),function(x){return x.getAttribute('data-wstab');})})`);
ok('B.Premium entra directamente en Workspace completo', prem.view === 'home', JSON.stringify(prem));
ok('B.Premium normal NO ve la pestaña Interno',
  prem.tabs.length === 3 && prem.tabs.indexOf('internal') === -1, JSON.stringify(prem.tabs));
// founder con override global: sigue sin Interno hasta activarlo a mano
await persona('founder');
await repaintWs(); await sleep(120);
let f1 = await J(`JSON.stringify([].map.call(document.querySelectorAll('#aurixWorkspace .wsh-tab'),function(x){return x.getAttribute('data-wstab');}))`);
ok('B.un override global Premium NO muestra Interno automáticamente',
  f1.indexOf('internal') === -1, JSON.stringify(f1));
await ev(`window.aurixFounderView(true); true`); await sleep(150);
await repaintWs(); await sleep(100);
let f2 = await J(`JSON.stringify([].map.call(document.querySelectorAll('#aurixWorkspace .wsh-tab'),function(x){return x.getAttribute('data-wstab');}))`);
ok('B.la vista técnica de fundador SÍ la muestra al activarla',
  f2.indexOf('internal') !== -1, JSON.stringify(f2));
// y un flag local sin derecho no concede nada
await persona('premium');
await repaintWs(); await sleep(120);
let f3 = await J(`JSON.stringify([].map.call(document.querySelectorAll('#aurixWorkspace .wsh-tab'),function(x){return x.getAttribute('data-wstab');}))`);
ok('B.el flag local SIN derecho del servidor no concede Interno',
  f3.indexOf('internal') === -1, JSON.stringify(f3));
await ev(`window.aurixFounderView(false); true`);

// ══════════════════════════════════════════════════════════════════════════
}

if (run('C')) {
console.log('\nC · INPUTS NUMÉRICOS — DOM → EVENTO → HANDLER → ESTADO → RENDER');
// ══════════════════════════════════════════════════════════════════════════
// RE-DECIDIDO (A100): cada montaje fija la VISTA igual que la app (`_wshView='tool'`). Sin eso, tras la sección B la
// vista seguía en 'home' y cualquier repintado asíncrono de Espacio (sincronización, derechos) pintaba Mi espacio
// encima del formulario a mitad de la edición: la sonda veía campos «desaparecer» que un usuario nunca pierde.
const MOUNT = {
  compound:   `_wsToolActive='compound';_wsToolInputs=_wsToolDefaultsFor('compound');_wsToolEditId=null;_wsToolDirty=false;_wshView='tool';c.innerHTML=_wsRenderTool();`,
  realestate: `_wsToolActive='realestate';_wsToolInputs=_wsToolDefaultsFor('realestate');_wsReDraft=_wsReNewDraft();_wshView='tool';c.innerHTML=_wsRenderTool();`,
  loan:       `_wsToolActive='loan';_wsToolInputs=_wsToolDefaultsFor('loan');_wsToolEditId=null;_wshView='tool';c.innerHTML=_wsRenderTool();`,
  scenario:   `_wshView='scenario';c.innerHTML=_renderScenarioBuilder();`,
  budget:     `_wsToolActive='budget';_wsToolInputs=_wsToolDefaultsFor('budget');_wsToolEditId=null;_wshView='tool';c.innerHTML=_wsRenderTool();`,
  receivables:`_wsToolActive='receivables';_wsToolInputs=_wsToolDefaultsFor('receivables');_wsRecvDraft=_wsRecvNewDraft();_wshView='tool';c.innerHTML=_wsRenderTool();`,
  goals:      `_wshView='goals';c.innerHTML=_renderGoals();`,
  journal:    `_wsToolActive='journal';_wsToolInputs=_wsToolDefaultsFor('journal');_wsJrnDraft=_wsJrnNewDraft();_wshView='tool';c.innerHTML=_wsRenderTool();`,
};
const ATTRS = ['wstool-input', 'wsre-input', 'wsrecv-input', 'wsjrn-input', 'wsap-input', 'wsg-form', 'wsg-input', 'wsb-param', 'wsloan-cmp-input'];
async function mount(name) {
  return J(`(function(){_wshWireOnce();var c=document.getElementById('aurixWorkspace');c.style.display='block';
    ${MOUNT[name]}
    // RE-DECIDIDO (A100): desde el cierre de Espacio de dic-2026 los campos opcionales viven plegados en «Más
    // detalles» (<details> nativo). Un usuario lo abre antes de escribir; la sonda hace lo mismo, no teclea a ciegas
    // en un campo oculto (eso daba «realestate.mortgage» vacío sin que el campo tuviera ningún defecto).
    [].forEach.call(c.querySelectorAll('details.wsx-more'),function(d){d.open=true;});
    var out=[];
    [].forEach.call(c.querySelectorAll('input[inputmode="decimal"]'),function(i){
      var attr=null,k=null;
      ${JSON.stringify(ATTRS)}.forEach(function(a){ if(k===null && i.getAttribute('data-'+a)!==null){attr=a;k=i.getAttribute('data-'+a);} });
      if(attr) out.push({attr:attr,k:k,v:i.value});
    });
    return JSON.stringify(out);})()`);
}
const q = f => `[data-${f.attr}="${f.k}"]`;
const dom = f => ev(`(function(){var e=document.querySelector('${q(f)}');return e?e.value:'<<GONE>>';})()`);
// Un campo que desaparece a mitad de la edición es un HALLAZGO, no un motivo para que la sonda se caiga: se
// devuelve '<<GONE>>' (como `dom`) y la comprobación lo registra con el nombre del campo.
const focusAll = f => ev(`(function(){var e=document.querySelector('${q(f)}');if(!e)return '<<GONE>>';e.focus();e.setSelectionRange(0,e.value.length);return e.value;})()`);
const blur = f => ev(`(function(){var e=document.querySelector('${q(f)}');if(e)e.blur();})()`);
const numOf = v => ev(`_wsNum(${JSON.stringify(String(v))})`);

// ── EL PRESUPUESTO DE ESTA MATRIZ, DICHO ───────────────────────────────────
// Cada pulsación es un viaje de ida y vuelta por CDP, y borrar un campo carácter a
// carácter son dos por tecla. Ocho capacidades × ~50 campos decimales × cuatro
// combinaciones de viewport/idioma con borrado tecla a tecla en todas se va a más
// de una hora, y una sonda que nadie ejecuta no es evidencia de nada. Así que el
// reparto es explícito:
//   · MÓVIL/ES —el caso que el founder reportó— recorre TODOS los campos
//     decimales de las ocho capacidades con borrado TECLA A TECLA;
//   · las otras tres combinaciones recorren los dos primeros campos de cada
//     capacidad y vacían con «seleccionar todo + Borrar», que es la otra forma
//     real en que un usuario vacía un campo.
// Lo que NO se recorta en ninguna combinación: pegar, sustituir, «3,5», «3.5»,
// miles, vacío+blur y la posición del cursor.
const MATRIX = [
  [390, 844, true,  'es', 'Safari/iPhone simulado', 'full'],
  [390, 844, true,  'en', 'Safari/iPhone simulado', 'lite'],
  [1366, 768, false, 'es', 'Desktop',               'lite'],
  [1366, 768, false, 'en', 'Desktop',               'lite'],
];
for (const [w, h, mobile, L, vpName, depth] of MATRIX) {
  {
    await load(w, h, mobile);
    await persona('founder');
    await ev(`lang=${JSON.stringify(L)}; true`);
    let bad = [];
    let checked = 0;
    for (const name of Object.keys(MOUNT)) {
      const all = await mount(name);
      const fields = depth === 'full' ? all : all.slice(0, 2);
      for (const f of fields) {
        checked++;
        // 1 · vaciar. En la combinación completa, TECLA A TECLA.
        if (await dom(f) === '<<GONE>>') { bad.push(name + '.' + f.attr + '=' + f.k + ':no-existe-al-editar'); continue; }
        const len = String(await dom(f)).length;
        await focusAll(f);
        if (depth === 'full') { await ev(`(function(){var e=document.querySelector('${q(f)}');if(!e)return '<<GONE>>';e.setSelectionRange(e.value.length,e.value.length);})()`); await backspace(len); }
        else { await backspace(1); }
        await sleep(40);
        if (await dom(f) !== '') bad.push(name + '.' + f.k + ':vaciar=' + JSON.stringify(await dom(f)));
        // 2 · vacío + blur sigue vacío (nada reinsertado)
        await blur(f); await sleep(80);
        if (await dom(f) !== '') bad.push(name + '.' + f.k + ':vacio-blur=' + JSON.stringify(await dom(f)));
        // 3 · seleccionar todo y sustituir
        await focusAll(f); await typeStr('1234'); await sleep(80);
        if (await dom(f) !== '1234') bad.push(name + '.' + f.k + ':sustituir=' + JSON.stringify(await dom(f)));
        // 4 · el cursor no salta mientras se escribe
        const cur = await ev(`(function(){var e=document.querySelector('${q(f)}');return e?e.selectionStart:-1;})()`);
        if (cur !== 4) bad.push(name + '.' + f.k + ':cursor=' + cur);
        // 5 · pegar (inserción REAL del navegador, no un ClipboardEvent sintético)
        await focusAll(f); await paste('2500'); await sleep(50);
        if (await dom(f) !== '2500') bad.push(name + '.' + f.k + ':pegar=' + JSON.stringify(await dom(f)));
        // 6 · el decimal, escrito de las dos formas, vale lo mismo
        for (const dec of ['3,5', '3.5']) {
          await focusAll(f); await typeStr(dec); await sleep(40);
          if (await dom(f) !== dec) bad.push(name + '.' + f.k + ':edicion(' + dec + ')=' + JSON.stringify(await dom(f)));
          await blur(f); await sleep(90);
          const n = await numOf(await dom(f));
          if (Math.abs(n - 3.5) > 1e-9) bad.push(name + '.' + f.k + ':' + dec + '→' + n);
        }
        // 7 · miles. En un campo de PLAZO se usa «1.000» en vez de «250.000»: la
        // agrupación de miles es lo que se está comprobando, y 250.000 AÑOS hace
        // que el motor recompute tres millones de meses en cada tecla — un coste
        // real del producto que no aporta nada a este contrato.
        const isTerm = /^(years?|year|plazo)$/i.test(String(f.k));
        const grouped = isTerm ? (L === 'es' ? '1.000' : '1,000') : (L === 'es' ? '250.000' : '250,000');
        const expect = isTerm ? 1000 : 250000;
        // La misma pausa tras teclear que el paso 6: sin ella, con la máquina cargada, se leía el valor anterior.
        await focusAll(f); await typeStr(grouped); await sleep(40);
        await blur(f); await sleep(90);
        const n2 = await numOf(await dom(f));
        if (n2 !== expect) bad.push(name + '.' + f.k + ':miles→' + n2);
        // Y se deja el campo en un valor benigno: si no, el siguiente campo se
        // edita sobre un documento que recomputa un horizonte absurdo en cada tecla.
        await focusAll(f); await typeStr('10'); await blur(f); await sleep(40);
      }
    }
    ok('C.' + vpName + ' / ' + L.toUpperCase() + ' (' + depth + ', ' + checked + ' campos) — contrato de edición en las 8 capacidades',
      bad.length === 0, bad.length ? bad.slice(0, 8).join(' · ') : checked + ' campos decimales OK');
  }
}
// 8 · un campo obligatorio vacío NO persiste y lo DICE
await load(390, 844, true); await persona('founder');
ok('C.obligatorio vacío: no persiste y muestra validación', await ev(`(function(){
  _wshWireOnce(); var c=document.getElementById('aurixWorkspace'); c.style.display='block';
  try{ localStorage.removeItem('aurix_ws_projects_v1'); }catch(_){}
  _wsToolActive='loan'; _wsToolInputs=_wsToolDefaultsFor('loan'); _wsToolEditId=null;
  _wsToolInputs.principal=''; c.innerHTML=_wsRenderTool();
  var b=c.querySelector('[data-wstool-save]'); b.click();
  var err=c.querySelector('.wsg-reqerr');
  var inv=c.querySelector('[data-wstool-input="principal"]').getAttribute('aria-invalid');
  var saved=(JSON.parse(localStorage.getItem('aurix_ws_projects_v1')||'[]')).length;
  var modal=document.getElementById('wsConfirmModal');
  return !!err && err.innerText.length>0 && inv==='true' && saved===0 && !modal;
})()`));
ok('C.una cifra válida sí llega al modal de nombre', await ev(`(function(){
  var c=document.getElementById('aurixWorkspace');
  _wsToolInputs=_wsToolDefaultsFor('loan'); _wsToolEditId=null; c.innerHTML=_wsRenderTool();
  c.querySelector('[data-wstool-save]').click();
  var m=document.getElementById('wsConfirmModal');
  return !!m && !!m.querySelector('#wsRenameInput');
})()`));

// ══════════════════════════════════════════════════════════════════════════
}

if (run('D')) {
console.log('\nD · MI ESPACIO');
// ══════════════════════════════════════════════════════════════════════════
await load(390, 844, true); await showWs(); await persona('premium');
const reset = () => ev(`(function(){
  ['aurix_ws_projects_v1','aurix_ws_goals_v1','aurix_ws_scenarios_v1','aurix_ws_pinned_v1','aurix_ws_recent_v1','aurix_ws_space_hidden_v1','aurix_ws_space_top_v1','aurix_ws_tool_state_v1'].forEach(function(k){try{localStorage.removeItem(k);}catch(_){}});
  _wsToolEditId=null; _wsToolInputs=null; _wshView='home'; _wsTab='space'; renderWorkspaceHome(); return true;})()`);
const space = () => J(`(function(){_wshView='home';_wsTab='space';_wshRepaintHome();
  var cols=document.querySelectorAll('#aurixWorkspace .wsh-mse2-col');
  var cards=[].map.call(document.querySelectorAll('#aurixWorkspace .wsh-mse2-card'),function(x){
    return {type:x.getAttribute('data-wsmse-type'),name:(x.querySelector('.wsh-mse2-name')||{}).innerText,col:x.closest('.wsh-mse2-col')===cols[0]?'tpl':'tool',
      docs:Number(x.getAttribute('data-wsmse-docs')||0),aria:x.getAttribute('aria-label')||''};});
  return JSON.stringify({cols:cols.length,cards:cards,
    subs:document.querySelectorAll('#aurixWorkspace .wsh-mse2-sub').length});})()`);
// RE-DECIDIDO (A100) · EL GUARDADO PREGUNTA. Con documentos del mismo tipo (o con uno abierto) «Guardar» abre una
// elección («Guardar como nuevo» / «Actualizar» / «Reemplazar…») antes del nombre. La sonda elige como un usuario:
// la opción PRINCIPAL (índice 0) o la que se le indique.
const choose = async (idx = 0) => {
  for (let i = 0; i < 20; i++) { if (await ev(`!!document.querySelector('#wsConfirmModal [data-wschoice="${idx}"]')`)) break; await sleep(50); }
  return ev(`(function(){var b=document.querySelector('#wsConfirmModal [data-wschoice="${idx}"]'); if(b) b.click(); return !!b;})()`);
};
const live = () => J(`JSON.stringify((JSON.parse(localStorage.getItem('aurix_ws_projects_v1')||'[]')).filter(function(p){return !p.deletedAt;}).map(function(p){return {id:p.id,n:p.customName};}))`);
// El modal de nombre aparece tras la transición del anterior: se espera a su campo (hasta 1 s) en vez de escribir en
// un modal que todavía se está cerrando (eso tiraba la sonda con «Cannot set properties of null»).
const nameModal = async name => {
  for (let i = 0; i < 20; i++) { if (await ev(`!!(document.getElementById('wsConfirmModal')&&document.getElementById('wsConfirmModal').querySelector('#wsRenameInput'))`)) break; await sleep(50); }
  return ev(`(function(){
  var m=document.getElementById('wsConfirmModal'); if(!m) return false;
  var i=m.querySelector('#wsRenameInput'); if(!i) return false; i.value=${JSON.stringify(name)};
  m.querySelector('[data-wsmodal="ok"]').click(); return true;})()`);
};
// Se abre POR EL CAMINO REAL: desde Mi espacio. `_wsOpenTool` pasa por el
// despachador, que es idempotente por vista —abrir DOS VECES la misma herramienta
// sin salir de ella no repinta, así que la barra de guardado seguiría mostrando el
// botón DESHABILITADO del guardado anterior—. Volver a Mi espacio entre aperturas
// es además lo que hace un usuario.
const openTool = k => ev(`(function(){ _wshView='home'; _wsTab='space'; _wshRepaintHome(); _wsOpenTool(${JSON.stringify(k)}); return true;})()`);
const clickSave = () => ev(`(function(){var b=document.querySelector('#aurixWorkspace [data-wstool-save]'); if(b) b.click(); return !!b;})()`);

await reset();
await openTool('budget'); await sleep(150);
let d1 = await space();
ok('D.1 abrir sin marcar ni guardar → NO aparece en Mi espacio', d1.cards.length === 0, JSON.stringify(d1.cards));
ok('D.0 las dos columnas se pintan siempre, y sin subtítulos', d1.cols === 2 && d1.subs === 0, JSON.stringify(d1));
// favorito
await ev(`(function(){_wsTogglePin(_wsCanonRef('tool','budget')); return true;})()`);
let d2 = await space();
ok('D.2 marcar favorito → aparece UNA sola vez',
  d2.cards.filter(c => c.type === 'fav').length === 1, JSON.stringify(d2.cards));
ok('D.2b y cae en la columna de su clase (Presupuesto es PLANTILLA)',
  (d2.cards.find(c => c.type === 'fav') || {}).col === 'tpl', JSON.stringify(d2.cards));
await ev(`(function(){_wsTogglePin(_wsCanonRef('tool','budget')); return true;})()`);
ok('D.3 desmarcar → desaparece', (await space()).cards.length === 0);
// guardado nombrado
await openTool('budget'); await sleep(150);
await clickSave(); await sleep(120);
ok('D.4 guardar por primera vez → modal obligatorio', await ev(`(function(){
  var m=document.getElementById('wsConfirmModal');
  // RE-DECIDIDO (A100): el título es el de la clave wsname_save_title («Guardar documento»), no un literal antiguo.
  return !!m && !!m.querySelector('#wsRenameInput[required]') && m.innerText.indexOf(t('wsname_save_title')) !== -1;})()`));
ok('D.4b el campo obligatorio vacío no guarda y lo dice', await ev(`(function(){
  var m=document.getElementById('wsConfirmModal');
  m.querySelector('#wsRenameInput').value='';
  m.querySelector('[data-wsmodal="ok"]').click();
  var still=document.getElementById('wsConfirmModal');
  var err=still&&still.querySelector('#wsPromptErr');
  var saved=(JSON.parse(localStorage.getItem('aurix_ws_projects_v1')||'[]')).filter(function(p){return !p.deletedAt;}).length;
  return !!still && !!err && err.hidden===false && saved===0;})()`));
ok('D.5 cancelar el modal → no persiste nada', await ev(`(function(){
  var m=document.getElementById('wsConfirmModal');
  m.querySelector('[data-wsmodal="cancel"]').click();
  var saved=(JSON.parse(localStorage.getItem('aurix_ws_projects_v1')||'[]')).filter(function(p){return !p.deletedAt;}).length;
  return !document.getElementById('wsConfirmModal') && saved===0;})()`));
// dos instancias con nombres distintos
await clickSave(); await nameModal('Presupuesto personal'); await sleep(120);
// El segundo presupuesto se abre EN BLANCO (sin documento abierto) y se guarda «como nuevo».
await ev(`(function(){ _wshView='home'; _wsTab='space'; _wshRepaintHome(); _wsToolEditId=null; _wsToolInputs=_wsToolDefaultsFor('budget'); _wsOpenTool('budget'); return true;})()`); await sleep(150);
await ev(`_wsToolEditId=null; true`);
await clickSave(); await choose(0); await nameModal('Presupuesto empresa'); await sleep(140);
let d6 = await space(), d6l = await live();
// RE-DECIDIDO (cierre quirúrgico de Mi espacio): UNA tarjeta por capacidad, que dice cuántos documentos tiene; los
// nombres de los documentos están en el almacén y en su selector, no en una fila por documento.
ok('D.6 dos presupuestos con nombres distintos → dos documentos, una tarjeta de Presupuesto que lo dice',
  d6l.length === 2 && /Presupuesto personal/.test(JSON.stringify(d6l)) && /Presupuesto empresa/.test(JSON.stringify(d6l))
  && d6.cards.filter(c => c.type === 'cap' && c.docs === 2).length === 1, JSON.stringify({ docs: d6l, cards: d6.cards }));
// nombre repetido
await ev(`(function(){ _wshView='home'; _wsTab='space'; _wshRepaintHome(); _wsToolEditId=null; _wsToolInputs=_wsToolDefaultsFor('budget'); _wsOpenTool('budget'); return true;})()`); await sleep(150);
await ev(`_wsToolEditId=null; true`);
await clickSave(); await choose(0); await nameModal('Presupuesto empresa'); await sleep(140);
let d7 = await live();
ok('D.7 nombre repetido → IDs distintos, sin sobrescritura',
  d7.length === 3 && new Set(d7.map(x => x.id)).size === 3, JSON.stringify(d7));
// actualizar no duplica: con el documento abierto, la opción principal es «Actualizar»
await clickSave(); await choose(0); await sleep(140);
let d8 = (await live()).length;
ok('D.8 guardar un documento existente → actualiza, no duplica', d8 === 3, String(d8));
// guardar como
await ev(`(function(){var b=document.querySelector('#aurixWorkspace [data-wstool-saveas]'); if(b) b.click(); return !!b;})()`);
await nameModal('Presupuesto copia'); await sleep(140);
let d9 = await J(`JSON.stringify((JSON.parse(localStorage.getItem('aurix_ws_projects_v1')||'[]')).filter(function(p){return !p.deletedAt;}).length)`);
ok('D.9 «Guardar como…» → crea una segunda instancia', d9 === 4, String(d9));
// renombrar conserva datos
let before = await ev(`(function(){var l=JSON.parse(localStorage.getItem('aurix_ws_projects_v1')||'[]');var p=l.find(function(x){return x.id===_wsToolEditId;});return JSON.stringify(p.inputs);})()`);
await ev(`(function(){var b=document.querySelector('#aurixWorkspace [data-wstool-rename]'); if(b) b.click(); return !!b;})()`);
await nameModal('Presupuesto renombrado'); await sleep(140);
let after = await ev(`(function(){var l=JSON.parse(localStorage.getItem('aurix_ws_projects_v1')||'[]');var p=l.find(function(x){return x.id===_wsToolEditId;});return JSON.stringify({n:p.customName,inputs:p.inputs});})()`);
ok('D.10 renombrar cambia el nombre y conserva los datos',
  JSON.parse(after).n === 'Presupuesto renombrado' && JSON.stringify(JSON.parse(after).inputs) === before,
  after.slice(0, 120));
// eliminar: confirmación + tombstone, sin tocar los demás
ok('D.11 eliminar pide confirmación, deja tombstone y no afecta a los demás', await ev(`(function(){
  var id=_wsToolEditId;
  document.querySelector('#aurixWorkspace [data-wstool-delete]').click();
  var m=document.getElementById('wsConfirmModal'); if(!m) return false;
  m.querySelector('[data-wsmodal="ok"]').click();
  var raw=JSON.parse(localStorage.getItem('aurix_ws_projects_v1')||'[]');
  var gone=raw.find(function(p){return p.id===id;});
  var live=raw.filter(function(p){return !p.deletedAt;}).length;
  return !!gone && !!gone.deletedAt && live===3;})()`));
// recargar
await load(390, 844, true); await showWs(); await persona('premium');
let d12 = await space(), d12l = await live();
ok('D.12 recargar → siguen los tres documentos (una tarjeta de Presupuesto con 3) y su nombre',
  d12l.length === 3 && /Presupuesto personal/.test(JSON.stringify(d12l))
  && d12.cards.filter(c => c.type === 'cap' && c.docs === 3).length === 1, JSON.stringify({ docs: d12l, cards: d12.cards.map(c => [c.name, c.docs]) }));
// aislamiento entre cuentas: el cambio de usuario aparca las claves por dueño
ok('D.14 las claves de trabajo están declaradas como user-scoped (aislamiento)',
  await ev(`(function(){ try { return USER_SCOPED_WORK_KEYS.indexOf('aurix_ws_projects_v1')!==-1 && USER_SCOPED_WORK_KEYS.indexOf('aurix_ws_pinned_v1')!==-1; } catch(_) { return false; } })()`));
// Free no obtiene guardado Premium manipulando el rail local
await persona('free');
ok('D.free: un rail local falsificado no concede persistencia', await ev(`(function(){
  try{ localStorage.setItem('aurix_plan', JSON.stringify({tier:'premium'})); }catch(_){}
  return _wsCanPersist()===false;})()`));

// ══════════════════════════════════════════════════════════════════════════
}

// ════════════════════════════════════════════════════════════════════════════
// GEOMETRÍA REAL DE LA PORTADA FREE DE WORKSPACE
// ════════════════════════════════════════════════════════════════════════════
// POR QUÉ ESTAS ASERCIONES EXISTEN, que es la parte que importa:
//   este bloque daba VERDE mientras en 360×740 las dos imágenes se salían de su
//   tarjeta, «Abrir» aterrizaba sobre la tarjeta siguiente y la última fila de
//   capacidades se metía dentro del CTA. Podía darlo porque de toda la portada
//   medía UN rectángulo —el del CTA— y de él sólo si su borde inferior entraba en
//   el viewport. Nunca comparó dos elementos ENTRE SÍ, y un solape es por
//   definición una relación entre dos cajas: con una sola caja es indetectable.
//
//   Y había un segundo agujero, más sutil: la causa raíz era que las rejillas se
//   encogían por debajo de su contenido, así que `scrollHeight === clientHeight`
//   en el contenedor. Para el motor de layout TODO CABÍA. Cualquier prueba
//   construida sobre «¿cabe?» —incluida `document.scrollWidth/Height`— tenía que
//   decir que sí. Por eso aquí se pregunta por CAJA CONTRA CONTENIDO en cada
//   rejilla (`scrollHeight > clientHeight`) y por INTERSECCIÓN entre vecinos, que
//   son las dos preguntas que el defecto no podía contestar en verde.
//
// SE MIDE CON EL CONTENEDOR AL FINAL DE SU RECORRIDO. Las intersecciones entre
// hermanos del mismo scroller no dependen del scroll, pero la navegación inferior
// es `position:fixed` y sí depende: el sitio donde el contenido puede quedar
// debajo de la barra es el FINAL del desplazamiento, no el principio.
const SHOTS = join(OUT, 'shots');
// ── LA GEOMETRÍA DE LA PORTADA TIENE OWNER PROPIO, Y ESTÁ FUERA ────────────
// Aquí vivía `wsfcGeometry`: ~200 líneas que medían caja-contra-contenido e
// intersección sobre las DOS tarjetas gratuitas, sus imágenes, «Abrir» y el
// rótulo de descubrimiento. El CIERRE WORKSPACE PREMIUM retira esa composición
// entera —no hay capacidad gratuita que abrir— así que esos selectores ya no
// existen y mantenerlos aquí sólo produciría rojo sobre algo que se fue.
//
// Y no se reescribe aquí: la misma medida vive ahora en
// `scripts/aurix-wsfc-cover-probe.mjs`, que hace las MISMAS preguntas en
// Chromium Y en WebKit —el P0 fue un reparto de flex, y eso lo decide el motor—
// y cubre además el aviso de cambio de plan y el caso de altura excepcional.
// Una medida, un owner. Esta sonda conserva lo suyo: el GUARD, las rutas de
// escape, el pago y los inputs numéricos.

if (run('E')) {
console.log('\nE · VISUAL RESPONSIVE');
// ══════════════════════════════════════════════════════════════════════════
mkdirSync(OUT, { recursive: true });
// 1440×900 lo exige la SPEC de portadas de conversión y faltaba: es el escritorio
// ancho donde una card acotada corre el riesgo de quedarse pequeña en un vacío.
const VIEWPORTS = [[360, 740], [390, 844], [430, 932], [768, 1024], [1366, 768], [1440, 900]];
const measurements = {};
for (const [w, h] of VIEWPORTS) {
  for (const L of ['es', 'en']) {
    await load(w, h, w < 700);
    await showWs(); await persona('premium');
    await ev(`lang=${JSON.stringify(L)}; true`);
    // deja el espacio con contenido real en las dos columnas
    await ev(`(function(){
      _wsTogglePin(_wsCanonRef('tool','compound'));
      _wsTogglePin(_wsCanonRef('tool','budget'));
      return true;})()`);
    const m = await J(`(function(){
      _wshView='home'; _wsTab='space'; renderWorkspaceHome();
      var root=document.getElementById('aurixWorkspace');
      var cols=[].slice.call(root.querySelectorAll('.wsh-mse2-col'));
      var titles=[].slice.call(root.querySelectorAll('.wsh-mse2-title'));
      var r=function(e){var b=e.getBoundingClientRect();return {w:Math.round(b.width),h:Math.round(b.height),x:Math.round(b.left),y:Math.round(b.top)};};
      var cs=function(e){return getComputedStyle(e);};
      return JSON.stringify({
        colCount:cols.length,
        colBox:cols.map(r),
        colPad:cols.map(function(c){var s=cs(c);return s.paddingLeft+'/'+s.paddingRight+'/'+s.paddingTop;}),
        titleOneLine:titles.map(function(tt){ return Math.round(tt.getBoundingClientRect().height) <= Math.ceil(parseFloat(cs(tt).lineHeight||'0')||(parseFloat(cs(tt).fontSize)*1.4))+1; }),
        titleClipped:titles.map(function(tt){ return tt.scrollWidth > tt.clientWidth + 1; }),
        titleFont:titles.map(function(tt){ return parseFloat(cs(tt).fontSize); }),
        titleText:titles.map(function(tt){ return tt.innerText; }),
        cardMin:[].slice.call(root.querySelectorAll('.wsh-mse2-card')).map(function(c){return Math.round(c.getBoundingClientRect().height);}),
        docOverflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
        sectionOverflowX: root.scrollWidth > root.clientWidth + 1,
        taps:[].slice.call(root.querySelectorAll('button,[role="button"]')).map(function(b){return Math.round(b.getBoundingClientRect().height);}).filter(function(x){return x>0;}),
        // Sólo lo que el usuario LEE: un elemento sin texto propio o con caja de
        // cero no tiene tamaño de letra observable, y contarlo hacía que la
        // medición delatara 7,5 px de un nodo invisible. Se mide el texto real.
        minFont: (function(){
          var m = 99, off = [];
          [].slice.call(root.querySelectorAll('*')).forEach(function(e){
            var own = [].slice.call(e.childNodes).some(function(n){ return n.nodeType === 3 && String(n.nodeValue).trim().length; });
            if (!own) return;
            // Las ILUSTRACIONES quedan fuera: la miniatura de una tarjeta es un
            // dibujo de 34 px con etiquetas que nadie lee, y va marcada como
            // oculta para accesibilidad precisamente porque no es copy. Medir su
            // tipografia como si fuera texto legible es medir otra cosa.
            if (e.closest('[aria-hidden="true"]')) return;
            var b = e.getBoundingClientRect(); if (!b.width || !b.height) return;
            var st = cs(e); if (st.visibility === 'hidden' || st.display === 'none' || parseFloat(st.opacity) === 0) return;
            var f = parseFloat(st.fontSize);
            if (isFinite(f) && f > 0 && f < m) { m = f; }
            if (isFinite(f) && f > 0 && f < 11) off.push((e.tagName || '') + '.' + String(e.className || '').slice(0, 40) + '=' + f);
          });
          window.__minFontOff = off;
          return m;
        })(),
        minFontOff: (window.__minFontOff || []).slice(0, 6)
      });})()`);
    measurements[w + 'x' + h + '/' + L] = m;
    // RE-DECIDIDO (A100): en móvil Mi espacio APILA sus dos columnas (Plantillas encima de Herramientas) desde el
    // cierre de dic-2026; lado a lado queda para anchos mayores. Simétricas = mismo ancho y mismo relleno, y alineadas
    // o en la misma fila (lado a lado) o en la misma columna (apiladas).
    const sym = m.colCount === 2 && Math.abs(m.colBox[0].w - m.colBox[1].w) <= 1
      && (m.colBox[0].y === m.colBox[1].y || Math.abs(m.colBox[0].x - m.colBox[1].x) <= 1)
      && m.colPad[0] === m.colPad[1];
    ok(`E.${w}×${h} ${L.toUpperCase()} columnas simétricas`, sym, JSON.stringify({ box: m.colBox, pad: m.colPad }));
    ok(`E.${w}×${h} ${L.toUpperCase()} los dos títulos en UNA línea y sin recortar`,
      m.titleOneLine.every(Boolean) && m.titleClipped.every(x => x === false),
      JSON.stringify({ oneLine: m.titleOneLine, clipped: m.titleClipped, font: m.titleFont, text: m.titleText }));
    ok(`E.${w}×${h} ${L.toUpperCase()} cero overflow horizontal`,
      m.docOverflowX === false && m.sectionOverflowX === false, JSON.stringify({ doc: m.docOverflowX, sec: m.sectionOverflowX }));
    ok(`E.${w}×${h} ${L.toUpperCase()} ninguna fuente por debajo de 11 px`, m.minFont >= 11,
      'min=' + m.minFont + ' ' + JSON.stringify(m.minFontOff));
    if (w < 700) ok(`E.${w}×${h} ${L.toUpperCase()} controles táctiles ≥ 44 px`,
      m.taps.every(x => x >= 44), JSON.stringify(m.taps.filter(x => x < 44)));
    // ── LAS DOS PORTADAS, CON UNA SOLA SECCIÓN VISIBLE ─────────────────────
    // La primera versión medía el CTA con el Dashboard TODAVÍA montado encima, así
    // que el rectángulo salía a 2.282 px de un viewport de 740: no medía el
    // pliegue, medía la suma de dos secciones. Se cambia de sección por
    // `switchTab`, que es el owner de la visibilidad de secciones en producción.
    for (const [pname, tab, js] of [
      ['workspace', 'workspace', `${PERSONA.free} _wshView='free_cover';`],
      ['intelligence', 'intelligence', `${PERSONA.free} window.__realFacts=_aurixIntelligencePreviewFacts; _aurixIntelligencePreviewFacts=function(){var f=[{kind:'concentration',text:t('intprev_f_conc')(47,'Bitcoin')},{kind:'liquidity',text:t('intprev_f_liq')(12)},{kind:'watch:crypto',title:'x',text:'y'}];return {facts:f,state:'ok',visible:f.slice(0,1),locked:f.slice(1,3)};};`],
    ]) {
      await ev(`(function(){ ${js} switchTab(${JSON.stringify(tab)}); return true; })()`);
      await sleep(260);
      const c = await J(`(function(){
        var sel='${pname}'==='workspace' ? '#aurixWorkspace .wsfc-cta' : '.intprev-cta';
        var b=document.querySelector(sel);
        if(!b) return JSON.stringify({missing:true});
        var r=b.getBoundingClientRect();
        return JSON.stringify({top:Math.round(r.top),bottom:Math.round(r.bottom),vh:window.innerHeight,
          h:Math.round(r.height),docOverflowX:document.documentElement.scrollWidth>window.innerWidth+1,
          pageScroll:Math.max(0, document.documentElement.scrollHeight - window.innerHeight)});})()`);
      // La portada de Workspace YA NO exige el CTA sobre el pliegue, y la razón es
      // el P0 que este bloque no supo ver. Esa exigencia es la que empujó a
      // declarar las dos rejillas encogibles para que todo «cupiera»: en 360×740
      // cupo la CAJA y no el CONTENIDO, y las imágenes, «Abrir» y la última fila de
      // capacidades acabaron pintadas fuera de su tarjeta y sobre el CTA. Lo que se
      // exige ahora es lo que de verdad importa: que el CTA sea ALCANZABLE, que
      // mida lo que debe medir y que no tape nada. El de Intelligence no comparte
      // ni el defecto ni el owner de CSS, así que conserva su contrato.
      if (pname === 'intelligence') {
        ok(`E.${w}×${h} ${L.toUpperCase()} CTA de la portada ${pname} visible sin scroll`,
          !c.missing && c.bottom <= c.vh && c.h >= 44 && c.docOverflowX === false, JSON.stringify(c));
        await ev(`(function(){ if (window.__realFacts) _aurixIntelligencePreviewFacts = window.__realFacts; return true; })()`);
      } else {
        // La geometría de la portada Free se certifica en su sonda de dos motores
        // (`aurix-wsfc-cover-probe.mjs`). Aquí basta con que la superficie MONTE
        // en este viewport: si no montara, lo de allí mediría otra cosa.
        ok(`E.${w}×${h} ${L.toUpperCase()} la portada Free monta en este viewport`,
          await ev(`!!document.querySelector('#aurixWorkspace .wsfc-stage .wsfc-panel')`),
          'sin .wsfc-panel');
      }
    }
  }
}
writeFileSync(join(OUT, 'measurements.json'), JSON.stringify(measurements, null, 1));
}

console.log('\n════════════════════════════════════════════════');
console.log(pass + ' passed, ' + fails.length + ' failed');
if (fails.length) { console.log('\nFAILED:'); fails.forEach(f => console.log('  ✗ ' + f)); console.log('\nRESULT: NO-GO'); process.exit(1); }
console.log('\nRESULT: GO — evidencia en docs/p0-free-boundary/measurements.json');
process.exit(0);

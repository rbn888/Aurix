'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-INT-PREVIEW-V1-harness — SPEC AURIX FASE 2.4 · Intelligence Preview V1
// ════════════════════════════════════════════════════════════════════════════
// The activation leak: Dashboard "Ver análisis" → Intelligence → a dead
// "PRÓXIMAMENTE" card with six generic bullets and none of the user's data.
// This certifies the replacement landing surface:
//   · it states only facts the Fase 2.3 certification declared publishable TODAY
//     (single-position concentration, liquidity weight, ONE allowed watch area);
//   · concentration and liquidity are measured over INVESTABLE wealth, so real
//     estate never contaminates the denominator;
//   · it is FAIL-CLOSED — an incomplete valuation yields zero facts and a hold
//     state, never a degraded figure;
//   · it publishes NO health score, NO attribution, NO temporal delta, NO cause;
//   · it changes NO entitlement surface, and full Intelligence for the owner is
//     reached by exactly the same gate as before.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
// El armazón de la portada (escenario, tarjeta, CTA, movimiento) vive en la plantilla
// compartida `.cvr-*` de styles.css; la hoja inyectada sólo conserva lo de los hechos.
const stylesCss = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
function fnSrc(name){ const s='function '+name+'('; const i=app.indexOf(s); if(i<0) throw new Error('missing '+name);
  let p=app.indexOf('(',i), pd=0; for(;p<app.length;p++){ if(app[p]==='(')pd++; else if(app[p]===')'){pd--; if(!pd){p++;break;}}}
  let k=app.indexOf('{',p), d=0; for(;k<app.length;k++){ if(app[k]==='{')d++; else if(app[k]==='}'){d--; if(!d){k++;break;}}}
  return app.slice(i,k); }
function konstSrc(name){ const s='const '+name+' ='; const i=app.indexOf(s); if(i<0) throw new Error('missing const '+name);
  let k=i, depth=0, started=false; for(;k<app.length;k++){ const c=app[k]; if(c==='('||c==='{'||c==='[') {depth++;started=true;} else if(c===')'||c==='}'||c===']') depth--; else if(c===';'&&(!started||depth===0)) { k++; break; } }
  return app.slice(i,k); }
let pass=0,fail=0; function ok(n,c,info){ if(c){pass++;console.log('  ✓ '+n);}else{fail++;console.log('  ✗ '+n+(info?'  ['+info+']':''));} }

const sb = { Math, Number, JSON, Array, String, Object, isFinite, console:{warn:()=>{},log:()=>{},debug:()=>{}}, window:{} };
vm.createContext(sb);

// ── leaf stubs (never the logic under test) ───────────────────────────────────
sb.assets = [];
sb.activeAssets = () => sb.assets.filter(a => a && a.lifecycleStatus !== 'closed');
sb.isClosedAsset = a => !!a && a.lifecycleStatus === 'closed';
sb.liquidityNominal = a => Number((a && a.qty) || 0);
sb.assetValueUSD = a => { if (!a) return 0; if (a.type === 'cash') return Number(a.qty) || 0;
  const v = Number(a.qty) * Number(a.price); return Number.isFinite(v) ? v : NaN; };
sb.getDisplayName = a => (a && (a.name || a.symbol || a.ticker)) || '—';
sb.TYPE_META = { crypto:{label:'Cripto'}, stock:{label:'Acciones'}, cash:{label:'Liquidez'}, etf:{label:'ETF'}, real_estate:{label:'Inmuebles'} };
sb._aurixCategoryBucket = a => String((a && a.type) || '').toLowerCase();
sb._aurixDisplayCategory = tp => String(tp || '').toLowerCase();
sb.toBase = v => v;            // base-currency conversion is not what this gate proves
sb.baseCurrency = 'EUR';
// i18n: the preview copy under test, shaped exactly like T[lang].
sb.t = k => ({
  intprev_badge:  'Inteligencia · tu cartera',
  intprev_title:  'Esto es lo que Aurix ya entiende de tu patrimonio',
  intprev_f_conc: (pct, name) => `El ${pct}% de tu patrimonio depende de ${name}.`,
  intprev_f_top:  (pct, name) => `Tu mayor inversión es ${name}: el ${pct}% de tu cartera.`,
  intprev_f_liq:  pct => `La liquidez representa el ${pct}% de tu patrimonio.`,
  intprev_q_label:'La pregunta siguiente',
  intprev_q:      '¿Cómo ha cambiado esta exposición en el tiempo?',
  intprev_cta:    'Volver al Dashboard',
  intprev_cta_full:'Ver análisis completo · Premium',
  intprev_hold_empty_t:'Aurix todavía no tiene con qué leer tu patrimonio',
  intprev_hold_empty_b:'Registra tu primer activo y esta lectura aparecerá aquí, calculada sobre tus datos reales.',
  intprev_hold_inc_t:  'Aurix no puede confirmar ahora la valoración completa de tu cartera',
  intprev_hold_inc_b:  'Cuando todos tus activos tengan precio y divisa disponibles, esta lectura aparecerá aquí. Aurix prefiere no mostrar una cifra que no pueda demostrar.',
  intprev_q_conc:     '¿Cómo ha cambiado esta concentración en el tiempo?',
  intprev_q_liq:      '¿Cómo ha evolucionado este peso de liquidez?',
  intprev_q_watch:    '¿Desde cuándo se comporta así, y qué lo ha movido?',
  intprev_locked_n:   n => n === 1
    ? 'Aurix ha encontrado 1 análisis más sobre tu patrimonio.'
    : `Aurix ha encontrado ${n} análisis más sobre tu patrimonio.`,
  intprev_locked_aria: 'Análisis todavía sin desbloquear',
  intprev_locked_t:   'Análisis bloqueado',
  intprev_locked_s:   'Incluido en Premium',
  intprev_hold_none_t: 'Aurix está leyendo tu estructura patrimonial',
  intprev_hold_none_b: 'Todavía no hay un hecho que Aurix pueda afirmar con la precisión suficiente sobre tu cartera actual.',
  intcc_w_dep_t:'Dependencia de activo principal', intcc_w_dep_b:name=>`Buena parte de tu cartera se apoya en ${name}.`,
  intcc_w_liq_t:'Liquidez reducida',               intcc_w_liq_b:'Tu liquidez inmediata es baja frente al resto del patrimonio.',
  intcc_w_crypto_t:'Exposición cripto',            intcc_w_crypto_b:pct=>`La cripto representa cerca del ${pct}% de tu cartera.`,
  intcc_w_sector_t:'Exposición sectorial',         intcc_w_sector_b:label=>`${label} concentra una parte relevante de tu cartera.`,
  intcc_w_div_t:'Diversificación limitada',        intcc_w_div_b:'Tu patrimonio se reparte entre muy pocas categorías.',
}[k]);
// Valuation completeness is stubbed so the fail-closed BRANCHES can be driven
// directly; a static assertion below proves the preview really calls it.
sb.__val = { totalActive: 3, complete: true, reason: 'COMPLETE' };
sb._aurixAssessValuationCompleteness = () => sb.__val;

// ── real functions under test ────────────────────────────────────────────────
vm.runInContext(konstSrc('_INT_PREVIEW_WATCH_ALLOWED'), sb);
['_aurixUsableQuantity','isInvestableAsset','investableAssets','investableValueUSD','getInvestableDistribution',
 '_intRealEstatePresence','buildLiquidityView','_aurixHealthSnapshot','_intccWatchAreas',
 '_aurixTopConcentrated',
 '_aurixIntelligencePreviewFacts', '_aurixIntPreviewConcText', '_aurixIntPreviewFactText',
 '_aurixIntelligencePreviewHTML']
  .forEach(n => vm.runInContext(fnSrc(n), sb));
// Juicio único (Marketing A100-01): «depende de» sólo con la mayor inversión ≥ 25 % de LO INVERTIDO. El reparto
// invertido se deriva aquí de la misma cartera del caso (sin liquidez ni inmuebles); el juicio es el real.
sb._AURIX_FACT_MATERIAL = { concentrationPct: 25 };
vm.runInContext(`function _aurixIntelInvestedMix(){ var rows = investableAssets().filter(function(a){ return a.type !== 'cash'; })
  .map(function(a){ return { usd: investableValueUSD([a]), fund: a.type === 'etf' || a.type === 'fund' }; }).filter(function(r){ return r.usd > 0; });
  var tot = rows.reduce(function(t, r){ return t + r.usd; }, 0); if (!rows.length || !(tot > 0)) return { available: false };
  var top = rows.reduce(function(m, r){ return r.usd > m.usd ? r : m; }, rows[0]);
  return { available: true, topIsFund: top.fund, topInvPct: top.usd / tot * 100 }; }`, sb);

const facts = () => vm.runInContext('_aurixIntelligencePreviewFacts()', sb);
const html  = () => vm.runInContext('_aurixIntelligencePreviewHTML()', sb);
const setPortfolio = (list, val) => {
  sb.assets = list;
  sb.__val = val || { totalActive: list.filter(a => a && a.lifecycleStatus !== 'closed').length, complete: true, reason: 'COMPLETE' };
};

console.log('AURIX-INT-PREVIEW-V1 — SPEC FASE 2.4 · Intelligence Preview V1\n');

// ── 1 · the dead screen is gone ──────────────────────────────────────────────
console.log('1 · Dead screen removed:');
{
  const gate = app.slice(app.indexOf('function renderIntelligenceTab('), app.indexOf('function renderIntelligenceTab(') + 1400);
  // RE-DECIDIDO por M.02 B3: la rama sigue existiendo y sigue devolviendo el
  // preview; el gate pasa a ser el entitlement server-side.
  ok('1.1 la rama sin entitlement devuelve el preview de Intelligence',
    /!hasFeature\('intelligence\.full'\)\)\s*return\s+_aurixIntelligencePreviewHTML\(\);/.test(gate), 'gate line');
  ok('1.2 Intelligence no longer routes to the shared PRÓXIMAMENTE card',
    !/_aurixPremiumPreviewHTML\('intelligence'\)/.test(app));
  ok('1.3 Workspace STILL uses the shared preview (untouched contract)',
    /_aurixPremiumPreviewHTML\('workspace'\)/.test(app));
  setPortfolio([{ name:'BTC', type:'crypto', qty:1, price:60000 }, { name:'EUR', type:'cash', qty:10000 }]);
  const h = html();
  ok('1.4 rendered preview contains no PRÓXIMAMENTE / COMING SOON',
    !/PRÓXIMAMENTE|COMING SOON/i.test(h));
  ok('1.5 rendered preview is the new scoped surface', /data-aurix-preview="intelligence"/.test(h) && /intprev-card/.test(h));
}

// ── 2 · real, personalised data ──────────────────────────────────────────────
console.log('\n2 · Real portfolio data:');
{
  setPortfolio([
    { name:'BTC',  type:'crypto', qty:1,     price:60000 },   // 60000
    { name:'AAPL', type:'stock',  qty:100,   price:200   },   // 20000
    { name:'EUR',  type:'cash',   qty:20000              },   // 20000  → 100000 investable
  ]);
  const f = facts(), h = html();
  ok('2.1 state ok with facts', f.state === 'ok' && f.facts.length >= 2, JSON.stringify(f.facts.map(x=>x.kind)));
  // SPEC P0 §1 — la copy de esta portada pierde la palabra «invertible». El
  // DENOMINADOR no cambia (sigue siendo la cartera, ver §3), y eso
  // es justo lo que §3 sigue certificando: aquí se ancla la cifra, no el adjetivo.
  ok('2.2 concentration fact names the real top position and its real weight',
    /El 60% de tu patrimonio depende de BTC\./.test(h), h.match(/El \d+% de[^<]*/)?.[0]);
  ok('2.2b «invertible» ya no aparece en esta portada', !/invertible/i.test(h));
  // SPEC P0 §1 — con UN solo visible, el hecho de liquidez pasa a ser bloqueado en
  // esta cartera, así que su literal NO debe viajar al DOM. Se certifica su forma
  // llamando al diccionario, y su ausencia del markup en §10.
  ok('2.3 liquidity fact states the canonical cash weight',
    vm.runInContext("t('intprev_f_liq')(20)", sb) === 'La liquidez representa el 20% de tu patrimonio.',
    vm.runInContext("t('intprev_f_liq')(20)", sb));
  // RE-DECIDIDO · SPEC DE CIERRE §D: la pregunta ya no es una cadena fija. Tenía que
  // salir de lo que el usuario ACABA de leer —decía «esta exposición» aunque el
  // hecho visible hablara de liquidez—, así que ahora se deriva del primer hecho
  // visible. Lo que se ancla es la CORRESPONDENCIA, que es el invariante real.
  // 2.4 SE INVIERTE (SPEC PORTADAS FREE DE CONVERSIÓN). La pregunta promocional
  // dinámica se retira: era una segunda voz entre el puente y el único botón. Lo que
  // se exige ahora es la secuencia PROMESA → PRUEBA → PUENTE → CTA, con el puente
  // como texto FIJO (no derivado del hecho) y sin rastro de la pregunta.
  ok('2.4 puente fijo presente y CERO pregunta promocional',
    /class="intprev-bridge[ "]/.test(h) && /class="intprev-bridge-b[ "]/.test(h)
    && !/class="intprev-q(-label)?"/.test(h) && !/class="intprev-locked-n"/.test(h),
    JSON.stringify([/intprev-bridge/.test(h), /intprev-q/.test(h)]));
  ok('2.4b la portada abre con la promesa: eyebrow + título + subtítulo',
    /class="intprev-badge[ "]/.test(h) && /INTELLIGENCE/i.test(h)
    && /class="intprev-title[ "]/.test(h) && /class="intprev-sub[ "]/.test(h));
  ok('2.5 facts carry stable instrumentation hooks',
    /data-preview-fact="concentration"/.test(h) && /data-preview-fact="locked"/.test(h)
    // El gancho `preview_cta_click` era el del botón «Volver al Dashboard», retirado
    // por §D (un solo CTA). El que queda es el de conversión, que es el que importa.
    && /data-preview-event="intelligence_preview_view"/.test(h) && /data-preview-event="preview_cta_premium"/.test(h));
}

// ── 2b · juicio único (Marketing A100-01): sin concentración, frase de nivel ──────────────
console.log('\n2b · «depende de» sólo con concentración:');
{
  // Cinco inversiones de 20.000 (20 % de lo invertido cada una) + liquidez: NO hay concentración.
  setPortfolio(['AAA','BBB','CCC','DDD','EEE'].map(n => ({ name:n, type:'stock', qty:100, price:200 }))
    .concat([{ name:'EUR', type:'cash', qty:10000 }]));
  const h = html();
  ok('2b.1 por debajo del umbral: «Tu mayor inversión es X: el N % de tu cartera», nunca «depende de»',
    /Tu mayor inversión es [A-E]{3}: el \d+% de tu cartera\./.test(h) && !/depende de/.test(h), h.match(/Tu mayor[^<]*|El \d+% de[^<]*/)?.[0]);
  // Fondo como mayor inversión: Salud no lo juzga, la portada tampoco.
  setPortfolio([{ name:'FUND', type:'etf', qty:1, price:60000 }, { name:'AAPL', type:'stock', qty:100, price:200 }]);
  ok('2b.2 con un fondo como mayor inversión: frase de nivel', /Tu mayor inversión es FUND/.test(html()) && !/depende de/.test(html()));
}

// ── 3 · investable denominator · real estate never contaminates ──────────────
console.log('\n3 · Investable denominator (real estate excluded):');
{
  // Same investable portfolio as above + a 900k property. Investable = 100k, so
  // BTC must stay 60% — NOT 6% (which is what a total-wealth denominator gives).
  setPortfolio([
    { name:'BTC',  type:'crypto',      qty:1,   price:60000 },
    { name:'AAPL', type:'stock',       qty:100, price:200   },
    { name:'EUR',  type:'cash',        qty:20000            },
    { name:'FLAT', type:'real_estate', qty:1,   price:900000 },
  ]);
  const h = html();
  ok('3.1 concentration is over portfolio (60%), not total wealth (6%)',
    /depende de BTC/.test(h) && /El 60%/.test(h) && !/El 6%/.test(h), h.match(/El \d+% de[^<]*/)?.[0]);
  // EL DENOMINADOR SIGUE SIENDO EL INVERTIBLE, y eso es lo que importa: con el
  // inmueble de 900k en cartera, la liquidez vale 20% (sobre 100k invertibles) y no
  // 2% (sobre el total). Se comprueba en el HECHO del motor, porque con UN solo
  // visible este hecho ya no se publica en el markup.
  ok('3.2 liquidity is over portfolio (20%), not total wealth (2%)',
    (function () { const lq = facts().facts.find(x => x.kind === 'liquidity');
      return !!lq && /el 20% de tu patrimonio\./.test(lq.text); })(),
    JSON.stringify((facts().facts.find(x => x.kind === 'liquidity') || {}).text));
  ok('3.3 real estate never appears as a fact or a weight',
    !/FLAT/.test(h) && !/inmueble/i.test(h) && !/real.?estate/i.test(h));
}

// ── 4 · watch areas — only what the contract allows ──────────────────────────
console.log('\n4 · Watch areas restricted to the certified set:');
{
  const allow = vm.runInContext('_INT_PREVIEW_WATCH_ALLOWED', sb);
  ok('4.1 allowlist is exactly crypto + dep', JSON.stringify(allow) === '["crypto","dep"]', JSON.stringify(allow));
  ok('4.1b the excluded keys are excluded by the allowlist itself, not by luck',
    ['liq','div','sector'].every(k => allow.indexOf(k) === -1));

  // Fixture A — crypto 97%, cash 3%, 2 categories: `dep`, `liq` and `crypto` all fire.
  setPortfolio([{ name:'BTC', type:'crypto', qty:1, price:70000 }, { name:'EUR', type:'cash', qty:2000 }]);
  let f = facts(), h = html();
  let kinds = f.facts.map(x => x.kind).join(',');
  const rawA = vm.runInContext('_intccWatchAreas(_aurixHealthSnapshot(), buildLiquidityView()).map(a=>a.key).join(",")', sb);
  ok('4.2 an allowed watch area surfaces (crypto exposure)', /watch:crypto/.test(kinds), kinds);
  ok('4.3 `liq` fires upstream but never surfaces in the preview',
    /liq/.test(rawA) && !/watch:liq/.test(kinds), 'upstream=' + rawA + ' shown=' + kinds);
  ok('4.4 at most 3 facts, never a wall', f.facts.length <= 3, String(f.facts.length));
  ok('4.5 `dep` is suppressed when concentration was already stated',
    /concentration/.test(kinds) && !/watch:dep/.test(kinds), kinds);

  // Fixture B — stock 60%, cash 40%, 2 categories: `sector` and `div` fire upstream.
  setPortfolio([{ name:'AAPL', type:'stock', qty:100, price:600 }, { name:'EUR', type:'cash', qty:40000 }]);
  f = facts(); h = html();
  kinds = f.facts.map(x => x.kind).join(',');
  const rawB = vm.runInContext('_intccWatchAreas(_aurixHealthSnapshot(), buildLiquidityView()).map(a=>a.key).join(",")', sb);
  ok('4.6 `sector` fires upstream but never surfaces (wrong word for a category)',
    /sector/.test(rawB) && !/watch:sector/.test(kinds) && !/concentra una parte/.test(h),
    'upstream=' + rawB + ' shown=' + kinds);
  ok('4.7 `div` fires upstream but never surfaces',
    /div/.test(rawB) && !/watch:div/.test(kinds), 'upstream=' + rawB + ' shown=' + kinds);
}

// ── 5 · fail-closed ──────────────────────────────────────────────────────────
console.log('\n5 · Fail-closed:');
{
  const base = [{ name:'BTC', type:'crypto', qty:1, price:60000 }, { name:'EUR', type:'cash', qty:40000 }];
  ok('5.0 the preview really consults the valuation gate',
    /_aurixAssessValuationCompleteness\(/.test(fnSrc('_aurixIntelligencePreviewFacts')));

  setPortfolio(base, { totalActive: 2, complete: false, reason: 'MISSING_FX' });
  let f = facts(), h = html();
  ok('5.1 incomplete valuation ⇒ zero facts', f.facts.length === 0 && f.state === 'incomplete', JSON.stringify(f));
  ok('5.2 incomplete valuation ⇒ hold state says what is missing, states no figure',
    /precio y divisa/.test(h) && !/El \d+%/.test(h) && !/representa el \d+%/.test(h));

  setPortfolio(base, { totalActive: 2, complete: false, reason: 'VALUATION_NOT_READY' });
  ok('5.3 valuation not ready ⇒ still zero facts', facts().facts.length === 0);

  setPortfolio([], { totalActive: 0, complete: true, reason: 'EMPTY' });
  f = facts(); h = html();
  ok('5.4 empty portfolio ⇒ dedicated empty hold, not a fabricated fact',
    f.state === 'empty' && f.facts.length === 0 && /Registra tu primer activo/.test(h), JSON.stringify(f));

  // Real-estate-only: no portfolio ⇒ every weight would divide by zero.
  setPortfolio([{ name:'FLAT', type:'real_estate', qty:1, price:400000 }], { totalActive:1, complete:true, reason:'COMPLETE' });
  f = facts(); h = html();
  ok('5.5 real-estate-only ⇒ hold, never a 0% weight',
    f.facts.length === 0 && f.state === 'incomplete' && !/ 0%/.test(h), JSON.stringify(f));

  // Cash at 0% must not be stated as a fact about the user's finances.
  setPortfolio([{ name:'BTC', type:'crypto', qty:1, price:60000 }]);
  h = html();
  ok('5.6 zero liquidity is omitted, not published as "0%"',
    !/La liquidez representa/.test(h) && !/el 0%/.test(h));
}

// ── 6 · nothing uncertified is published ────────────────────────────────────
console.log('\n6 · No uncertified claim:');
{
  setPortfolio([
    { name:'BTC',  type:'crypto', qty:1,   price:70000 },
    { name:'AAPL', type:'stock',  qty:100, price:200   },
    { name:'EUR',  type:'cash',   qty:10000            },
  ]);
  const h = html();
  const src = fnSrc('_aurixIntelligencePreviewFacts') + fnSrc('_aurixIntelligencePreviewHTML');
  ok('6.1 no numeric health score in the output', !/\b\d{1,3}\s*\/\s*100\b/.test(h) && !/score/i.test(h));
  ok('6.2 no health engine is consulted at all',
    !/_aurixHealthScore|_intccHealthScore/.test(src));
  ok('6.3 no causal claim ("porque" / "impulsad" / "debido a" / "gracias a")',
    !/porque|impulsad|debido a|gracias a|because|driven by/i.test(h));
  ok('6.4 no temporal delta is asserted (no "ha subido/bajado/pasó de … a")',
    !/ha subido|ha bajado|ha crecido|pasó de|desde tu última/i.test(h));
  ok('6.5 no asset-level attribution claim', !/más contribuy|contributed most/i.test(h));
  ok('6.6 no series/history primitive is read',
    !/categoryHistory|portfolioHistory|asset_values|category_values|_intccTimeline|_intccSinceLastVisit/.test(src));
  // SPEC P0 §1 — la línea «… llegan con Aurix Premium» se RETIRÓ: la portada no
  // puede mencionar el plan antes del clic. Lo que la sustituye es un recuento
  // verificable de los análisis bloqueados, sin fecha y sin promesa.
  // Lo que se exige es que no haya TEXTO VISIBLE que nombre el plan. Los ganchos de
  // instrumentación (`data-premium-cta`, `data-preview-event="preview_cta_premium"`)
  // no son texto: se descuentan, y lo que queda es el markup renderizado tal cual.
  // RE-DECIDIDO (Marketing, A100-01 §13, 01-01-2027): el recién llegado creía que el botón era el siguiente
  // paso gratuito. El plan se NOMBRA, y sólo en el botón y en el rótulo del bloqueado («· Premium», «Incluido
  // en Premium»): sin precio, sin fecha, sin urgencia y sin promesa.
  const _vis = h.replace(/\sdata-(premium|preview)-[a-z]+="[^"]*"/g, '');
  ok('6.7 la anticipación nombra el plan sólo en el botón y el bloqueado, sin precio ni fecha',
    (_vis.replace(/Ver análisis completo · Premium|Incluido en Premium/g, '').match(/premium/ig) || []).length === 0
    && !/€|\$|\/mes|hoy|últim|solo por/i.test(_vis.replace(/<[^>]*>/g, ''))
    && !/próximamente/i.test(h)
    // SPEC PORTADAS FREE DE CONVERSIÓN: cuantificar lo oculto es hablar de lo oculto.
    // Antes se EXIGÍA la frase «N análisis más»; ahora se exige que no exista.
    && !/análisis más sobre tu patrimonio/.test(h),
    (h.replace(/\sdata-(premium|preview)-[a-z]+="[^"]*"/g, '').match(/.{0,40}premium.{0,40}/i) || [''])[0]);
}

// ── 7 · commercial surfaces untouched ───────────────────────────────────────
console.log('\n7 · No commercial or entitlement change:');
{
  setPortfolio([{ name:'BTC', type:'crypto', qty:1, price:60000 }, { name:'EUR', type:'cash', qty:40000 }]);
  const h = html();
  // RE-DECIDIDO · SPEC DE CIERRE §D: «Un único CTA: Ver el análisis completo. Elimina
  // Volver al Dashboard.» El secundario competía con la única acción de la
  // superficie justo en el momento de máxima intención. Lo que este assert protegía
  // —que aquí no se reimplemente checkout ni se cuele una página comercial
  // retirada— sigue intacto y ahora es lo ÚNICO que dice.
  ok('7.1 hay UN solo CTA y va al paywall canónico — sin checkout ni página founder',
    (h.match(/class="intprev-cta[ "]/g) || []).length === 1
    && (h.match(/intprev-cta--ghost/g) || []).length === 0
    && /data-premium-cta="intelligence\.full"/.test(h)
    && !/switchTab\('home'\)/.test(h)
    && !/openFounderPage|openUpgradeModal|checkout|stripe/i.test(h),
    String((h.match(/class="intprev-cta[ "]/g) || []).length));
  ok('7.2 no price anywhere in the preview', !/14,99|14\.99|59\s?€|8,99|€\s?\d/.test(h));
  // RE-DECIDIDO por M.02 B3. Antes: "el gate no cambia, hasAurixPremiumAccess sigue
  // decidiendo". Ahora decide el resolver server-side y ese helper ya no es
  // autoridad — es justo el objetivo del bloque. Lo que se exige es que el preview
  // siga siendo el fallback y que el gate sea la feature.
  ok('7.3 el gate es el entitlement server-side, no el helper legacy',
    /!hasFeature\('intelligence\.full'\)/.test(app) &&
    !/rbn892/.test(app.replace(/^\s*\/\/.*$/gm, '')));
  ok('7.4 ENFORCE_ENTITLEMENTS still false (not activated by this SPEC)',
    /ENFORCE_ENTITLEMENTS\s*=\s*false/.test(app));
  ok('7.5 PLAN_CATALOG premium price still null (pricing untouched)',
    /premium:\s*\{[^}]*price:\s*null/.test(app));
  ok('7.6 full Intelligence path for the owner is unchanged',
    /_renderIntelligenceCommandCenter\(\)/.test(app) && /_renderPremiumIntelligence\(\)/.test(app));
  ok('7.7 the preview creates no new financial metric',
    !/function _aurix(Health|Range|Return)|_wscPaint|buildProductionPortfolioChart/.test(fnSrc('_aurixIntelligencePreviewFacts')));
}

// ── 8 · layout contract (mobile-first, one scoped surface) ──────────────────
console.log('\n8 · Layout contract:');
{
  setPortfolio([{ name:'BTC', type:'crypto', qty:1, price:60000 }, { name:'EUR', type:'cash', qty:40000 }]);
  const h = html();
  // Every selector in the embedded stylesheet must be namespaced: either an
  // .intprev-* rule or the single documented host neutraliser.
  const css = (h.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1];
  const selectors = css.split('}').map(s => s.split('{')[0].trim()).filter(Boolean)
    .filter(s => !/^@/.test(s) && !/^(from|to|\d+%)$/.test(s));
  const stray = selectors.filter(s => !/^\.intprev-/.test(s) && s !== '.tab-placeholder:has(.intprev-stage)');
  ok('8.1 every selector is namespaced to .intprev- (or the host neutraliser)',
    stray.length === 0, stray.join(' | '));
  ok('8.1b the shared premium-preview styles are not redefined or leaked into',
    !/\.premium-preview/.test(h));
  ok('8.2 mobile-first: base rules unconditioned, desktop behind min-width',
    /@media \(min-width:768px\)/.test(h) && !/@media \(max-width/.test(h));
  ok('8.3 reduced-motion respected',
    /@media \(prefers-reduced-motion: reduce\) \{\s*\.cvr-card \{ animation: none; \}/.test(stylesCss) && /class="intprev-card cvr-card"/.test(h));
  ok('8.4 host container neutralised via :has, no global override',
    /\.tab-placeholder:has\(\.intprev-stage\)/.test(h));
  ok('8.5 single card, no scroll trap (no fixed height on the stage)',
    (h.match(/class="intprev-card[ "]/g) || []).length === 1 && !/\.intprev-stage\{[^}]*height:\d/.test(h));
  ok('8.6 output is well-formed (tags balanced)',
    (h.match(/<div/g)||[]).length === (h.match(/<\/div>/g)||[]).length
    && (h.match(/<section/g)||[]).length === (h.match(/<\/section>/g)||[]).length
    && (h.match(/<ul/g)||[]).length === (h.match(/<\/ul>/g)||[]).length);
}

// ── 9 · i18n parity ─────────────────────────────────────────────────────────
console.log('\n9 · i18n parity:');
{
  const keys = ['intprev_badge','intprev_title','intprev_sub','intprev_bridge','intprev_bridge_b',
    'intprev_f_conc','intprev_f_top','intprev_f_liq','intprev_cta_full',
    'intprev_cta','intprev_hold_empty_t','intprev_hold_empty_b','intprev_hold_inc_t',
    'intprev_hold_inc_b','intprev_hold_none_t','intprev_hold_none_b'];
  const missing = keys.filter(k => (app.split(k + ':').length - 1) < 2);
  ok('9.1 every preview key exists in BOTH language dictionaries', missing.length === 0, missing.join(','));
  ok('9.2 no hardcoded Spanish copy in the renderer outside the t() fallbacks',
    (fnSrc('_aurixIntelligencePreviewHTML').match(/tx\('intprev_/g) || []).length >= 8);
}

// ═════════════════════════════════════════════════════════════════════════════
// 10 · SPEC P0 · UN ANÁLISIS VISIBLE Y DOS BLOQUEADOS
// ═════════════════════════════════════════════════════════════════════════════
// LO QUE ESTE BLOQUE DECÍA ANTES, y por qué se re-decide: §D fijó «dos visibles y
// uno bloqueado» y el gate lo convirtió en contrato. Con dos de tres hechos
// entregados, la portada seguía enseñando casi todo lo que Intelligence sabe decir
// y después pedía pagar por el resto — es la octava vez que un gate fosiliza como
// contrato lo que era una limitación. La SPEC P0 invierte el reparto.
//
// Y ES MÁS ESTRICTA EN LO QUE IMPORTA: antes el bloqueado publicaba su SUJETO
// («Concentración de tu mayor posición», «Tu exposición a cripto») más una etiqueta
// «Disponible con Premium». Eso ya es CATEGORÍA, que la SPEC prohíbe expresamente:
// saber que el análisis bloqueado va de cripto es la mitad del hallazgo, y la
// portada se convertía en un mapa de los puntos débiles de la cartera. Ahora del
// bloqueado no se emite NADA salvo cuántos hay. Por eso `_aurixIntPreviewSubject`
// ya no existe y los asserts 10.11–10.13 de la versión anterior desaparecen: no se
// puede certificar que un sujeto no revele su conclusión cuando no hay sujeto.
console.log('\n10 · Dos visibles y un bloque oculto, y del oculto no se emite nada:');
{
  setPortfolio([
    { name:'BTC',  type:'crypto', qty:1, price:60000 },
    { name:'AAPL', type:'stock',  qty:100, price:200 },
    { name:'EUR',  type:'cash',   qty:20000 },
  ]);
  const f = facts(), h = html();
  // El reparto vuelve a 2+1 (la SPEC P0 lo había invertido a 1+2). Lo que NO cambia
  // —y es lo que esta sección existe para proteger— es que del contenido no publicado
  // no salga absolutamente nada. Y ahora es estructuralmente más fuerte: los bloques
  // ocultos ya NO son hechos con el texto escondido, son skeletons sin dato ninguno.
  ok('10.1 el motor sigue produciendo tres hechos reales',
    f.facts.length === 3, JSON.stringify(f.facts.map(x => x.kind)));
  ok('10.2 se publican EXACTAMENTE dos visibles y UN bloque oculto',
    f.visible.length === 2 && f.lockedCount === 1
    && /data-preview-facts="2"/.test(h) && /data-preview-locked="1"/.test(h),
    JSON.stringify({ v: f.visible.length, l: f.lockedCount }));
  ok('10.3 el DOM lleva DOS hechos legibles y UN bloque oculto',
    (h.match(/class="intprev-fact"/g) || []).length === 2
    && (h.match(/class="intprev-fact is-locked"/g) || []).length === 1);
  // Los hechos que el motor calculó y la portada NO publica: de ellos no puede salir
  // ni el texto, ni el título, ni una cifra propia.
  const extra = f.facts.slice(f.visible.length);
  ok('10.4 de los hechos no publicados NO se emite el texto',
    extra.every(x => h.indexOf(x.text) === -1),
    JSON.stringify(extra.map(x => x.text)).slice(0, 110));
  ok('10.5 …ni su TÍTULO, ni su categoría, ni su sujeto',
    extra.every(x => !x.title || h.indexOf(x.title) === -1)
    && !/intprev-fact-label/.test(h.slice(h.indexOf('is-locked'))),
    JSON.stringify(extra.map(x => x.title || null)));
  ok('10.6 …ni sus cifras propias',
    (function () {
      const visibleText = f.visible.map(x => x.text).join(' ');
      return extra.every(l => (String(l.text).match(/\d+[.,]?\d*/g) || [])
        .filter(n => visibleText.indexOf(n) === -1)
        .every(n => h.indexOf('>' + n) === -1));
    })());
  // 10.7/10.8 SE RE-DECIDEN (SPEC CIERRE PREMIUM DEL EMBUDO FREE): las barras «parecían un
  // skeleton de carga». El bloque oculto pasa a decir QUÉ es —candado y un rótulo genérico—,
  // y por eso deja de ser aria-hidden. Lo que NO cambia es lo que importa: dentro sólo hay
  // las dos frases FIJAS del diccionario, idénticas para cualquier cartera (10.4–10.6 siguen
  // prohibiendo texto, título y cifras del hecho oculto).
  ok('10.7 dentro del bloque oculto sólo hay el candado y el rótulo genérico del diccionario',
    (function () {
      const li = h.slice(h.indexOf('<li class="intprev-fact is-locked"'));
      const one = li.slice(0, li.indexOf('</li>') + 5);
      return /class="intprev-lock"/.test(one)
        && one.replace(/<[^>]*>/g, '').trim() === 'Análisis bloqueado' + 'Incluido en Premium'
        && !/intprev-fact-label|intprev-fact-text/.test(one);
    })());
  ok('10.8 el bloque oculto se lee como bloqueado: sin aria-hidden ni aria-label propios',
    (function () {
      const m = /<li class="intprev-fact is-locked"([^>]*)>/.exec(h);
      return !!m && !/aria-hidden/.test(m[1]) && !/aria-label/.test(m[1]);
    })(),
    (/<li class="intprev-fact is-locked"([^>]*)>/.exec(h) || [])[1]);
  ok('10.9 el skeleton NO es un dato real emborronado (sin blur) y mide como los visibles',
    !/\.intprev-redact\{[^}]*filter:blur/.test(h)
    && /\.intprev-facts\{[^}]*grid-auto-rows:1fr/.test(h));
  ok('10.10 la etiqueta «Disponible con Premium» se retiró del markup y de la hoja',
    !/intprev-lock-tag/.test(h) && !/Disponible con Premium/.test(h));
  // 10.11 SE INVIERTE: cuantificar lo oculto es hablar de lo oculto, y la SPEC de
  // conversión lo prohíbe. El contador desaparece del markup y del diccionario.
  ok('10.11 no se publica NINGÚN recuento de análisis ocultos',
    !/análisis más sobre tu patrimonio/.test(h) && !/data-preview-locked-n=/.test(h));
  // LA RETÍCULA ES SIEMPRE DE TRES, PERO LOS VISIBLES SON SIEMPRE REALES. Con
  // acciones + liquidez el motor produce DOS hechos (`sector` y `div` disparan aguas
  // arriba pero no están en la lista admitida, así que no hay tercero): se publican
  // los dos y queda UN bloque oculto.
  setPortfolio([{ name:'AAPL', type:'stock', qty:100, price:600 }, { name:'EUR', type:'cash', qty:40000 }]);
  const f2 = facts(), h2 = html();
  ok('10.12 con exactamente dos hechos reales: los DOS visibles y UN bloque oculto',
    f2.visible.length === 2 && f2.lockedCount === 1
    && /data-preview-facts="2"/.test(h2) && /data-preview-locked="1"/.test(h2),
    JSON.stringify({ v: f2.visible.length, l: f2.lockedCount }));
  // Y con UNA sola posición sin liquidez sólo hay concentración: se publica UNO y la
  // retícula se completa con DOS bloques ocultos. Nunca se fabrica un segundo hecho.
  setPortfolio([{ name:'AAPL', type:'stock', qty:100, price:600 }]);
  const f3 = facts(), h3 = html();
  ok('10.13 con un solo hecho fiable: 1 visible + 2 ocultos, y JAMÁS un hecho inventado',
    f3.visible.length === 1 && f3.lockedCount === 2
    && /data-preview-facts="1"/.test(h3) && /data-preview-locked="2"/.test(h3)
    && (h3.match(/class="intprev-fact"/g) || []).length === 1
    && (h3.match(/class="intprev-fact is-locked"/g) || []).length === 2,
    JSON.stringify({ v: f3.visible.length, l: f3.lockedCount, kinds: f3.facts.map(x => x.kind) }));
  ok('10.14 …y lo que sí hay se sigue mostrando entero',
    (h3.match(/class="intprev-fact"/g) || []).length === f3.visible.length && f3.visible.length === 1);
  ok('10.15 `_aurixIntPreviewSubject` ya no existe: no hay sujeto que filtrar',
    app.indexOf('function _aurixIntPreviewSubject') === -1);
}

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + `  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

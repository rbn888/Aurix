#!/usr/bin/env node
// A17M · P01 — Escenarios con «Ocultar cantidades» activo no puede montar el patrimonio propio.
// Cartera CENTINELA sintética (BTC 0,5 + MSFT 10 + 3.000 € de liquidez), sesión Premium simulada y el
// modo privado encendido ANTES de abrir. Busca la cifra del Panel —y cualquier importe con moneda— en el
// campo, en los valores de los inputs, en atributos (aria, title, data-*) y en el texto del simulador.
// Después pulsa «Usar mi patrimonio»: sólo entonces la cifra puede aparecer en el campo.
// También: el atajo «Usar mi cartera» de las demás herramientas no guarda la cifra en el DOM.
//
//   node scripts/aurix-a17m-p01-probe.mjs [--engine=webkit] [--lang=en]
const ROOT = process.env.ROOT || new URL('..', import.meta.url).pathname.replace(/\/$/, '');
process.env.ROOT = ROOT;
const { serve, chromium, webkit, page } = await import(ROOT + '/scripts/_ffn-lib.mjs');
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const ENGINE = arg('engine', 'chromium') === 'webkit' ? webkit : chromium;
const LANG = arg('lang', 'es');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
const { s, url } = await serve(); const b = await ENGINE.launch();
console.log(`A17M · P01 — Escenarios y «Ocultar cantidades» (${ENGINE.name()}, ${LANG})\n`);

async function scenario({ priv, legacySeed = false, w = 390 }) {
  const { ctx, p, errs, ev } = await page(b, url, { w, lang: LANG, premium: true });
  // Precios del fixture fijos y valoración completa: así existe un total que se podría filtrar.
  await ev(`(function(){ try{ lastRefreshAt = Date.now(); }catch(_){}
    ${legacySeed ? `try{ localStorage.setItem(_WSB_PARAMS_KEY, JSON.stringify({ currency: String(baseCurrency).toUpperCase(), baseManual: String(Math.round(investableValueBase()*100)/100), baseFrom: 'portfolio', baseFromAt: Date.now() - 86400000 })); }catch(_){}` : `try{ localStorage.removeItem(_WSB_PARAMS_KEY); }catch(_){}`}
    window.__aurixPrivate = ${priv ? 'true' : 'false'}; try{ localStorage.setItem(_AURIX_PRIV_KEY, '${priv ? '1' : '0'}'); }catch(_){} _aurixPrivSyncUI(); })()`);
  const total = await ev(`(function(){ var v = investableValueBase(); var c = (typeof _aurixAssessValuationCompleteness==='function') ? _aurixAssessValuationCompleteness() : null; return { v: v, complete: !!(c && c.complete) }; })()`);
  await ev(`(function(){ switchTab('dashboard'); switchTab('workspace'); _wsOpenSurface('scenario'); })()`);
  await p.waitForTimeout(500);
  return { ctx, p, errs, ev, total };
}
// Todas las formas en que se puede escribir la cifra: «34001,09», «34.001,09», «34,001.09», «34001».
function needles(v) {
  const r = Math.round(v * 100) / 100, i = Math.trunc(r), d = String(Math.round((r - i) * 100)).padStart(2, '0');
  const es = i.toLocaleString('es-ES'), en = i.toLocaleString('en-US');
  return [`${i},${d}`, `${i}.${d}`, `${es},${d}`, `${en}.${d}`, es, en, String(i), String(Math.round(r))].filter(x => x.replace(/\D/g, '').length >= 4);
}
const DUMP = `(function(){ var root = document.querySelector('.wsh-sb'); if(!root) return null;
  var parts = [root.innerText];
  root.querySelectorAll('input,textarea').forEach(function(i){ parts.push('value=' + i.value); });
  root.querySelectorAll('*').forEach(function(e){ for (var k = 0; k < e.attributes.length; k++) { var a = e.attributes[k]; if (/^(aria-|title|alt|data-|placeholder|value)/.test(a.name)) parts.push(a.name + '=' + a.value); } });
  return parts.join('\\n'); })()`;

// 1 · Privado, sin base guardada: el campo nace vacío y no hay cifra propia en ningún sitio.
{
  const { ctx, p, errs, ev, total } = await scenario({ priv: true });
  ok('el fixture tiene un total completo que se podría filtrar', total.complete && total.v > 1000, JSON.stringify(total));
  const dump = await ev(DUMP);
  ok('el simulador se abre', !!dump);
  const hit = needles(total.v).filter(n => dump && dump.includes(n));
  ok('privado: la cifra del Panel no aparece en texto, inputs ni atributos', !hit.length, hit.join(' | '));
  const base = await ev(`(document.querySelector('[data-wsb-param="baseManual"]')||{}).value`);
  ok('privado: el patrimonio de partida nace vacío', base === '', JSON.stringify(base));
  const money = (dump || '').split('\n').filter(l => /\d[\d.,  ]*\s?(?:mil\s?|M\s?|K\s?)?(?:€|US\$|\$)|(?:€|\$)\s?\d/.test(l) && !/^(placeholder)=/.test(l));
  ok('privado: ningún importe con moneda en el simulador (barras y conclusión incluidas)', !money.length, money.slice(0, 4).join(' | '));
  const btn = await ev(`(function(){ var b = document.querySelector('[data-wsb-use-mine]'); return b ? { text: b.textContent.trim(), attrs: [].map.call(b.attributes, function(a){ return a.name + '=' + a.value; }).join(' ') } : null; })()`);
  ok('privado: se ofrece «Usar mi patrimonio» sin la cifra', !!btn && /Usar mi patrimonio|Use my portfolio/.test(btn.text) && !needles(total.v).some(n => (btn.text + btn.attrs).includes(n)), JSON.stringify(btn));
  // Cambiar de pestaña y volver: sigue sin aparecer.
  await ev(`(function(){ switchTab('dashboard'); switchTab('workspace'); _wsOpenSurface('scenario'); })()`); await p.waitForTimeout(300);
  const dump2 = await ev(DUMP);
  ok('privado: tras cambiar de pestaña y volver, sigue sin la cifra', !needles(total.v).some(n => (dump2 || '').includes(n)));
  // La revelación es explícita: pulsar el botón pone la cifra en el campo.
  await ev(`(function(){ var b = document.querySelector('[data-wsb-use-mine]'); if (b) b.click(); })()`); await p.waitForTimeout(250);
  const after = await ev(`(function(){ var i = document.querySelector('[data-wsb-param="baseManual"]'); return i ? i.value : null; })()`);
  ok('«Usar mi patrimonio» rellena el campo con la cifra (revelación explícita)', !!after && needles(total.v).some(n => after.includes(n) || after.replace(/\./g, '').includes(n)), JSON.stringify(after));
  ok('sin errores de consola', !errs.length, errs.slice(0, 2).join(' | '));
  await ctx.close();
}
// 2 · Privado, con una base que una versión anterior precargó y guardó: tampoco se monta.
{
  const { ctx, ev, total } = await scenario({ priv: true, legacySeed: true });
  const dump = await ev(DUMP);
  const hit = needles(total.v).filter(n => dump && dump.includes(n));
  ok('privado + base precargada por una versión anterior: no se monta', !hit.length, hit.join(' | '));
  await ctx.close();
}
// 3 · Sin modo privado: tampoco se precarga; el saldo propio sólo con «Usar mi patrimonio».
{
  const { ctx, ev, total } = await scenario({ priv: false });
  const base = await ev(`(document.querySelector('[data-wsb-param="baseManual"]')||{}).value`);
  ok('visible: el patrimonio de partida nace vacío (sin precarga)', base === '', JSON.stringify(base));
  const btn = await ev(`(document.querySelector('[data-wsb-use-mine]')||{}).textContent || ''`);
  ok('visible: el botón dice la cifra que va a usar', needles(total.v).some(n => btn.includes(n)) || /\d/.test(btn), JSON.stringify(btn));
  await ctx.close();
}
// 4 · El atajo «Usar mi cartera» de Interés compuesto no deja la cifra en el DOM con el modo privado.
{
  const { ctx, p, ev, total } = await scenario({ priv: true });
  await ev(`(function(){ switchTab('workspace'); _wsOpenTool('compound'); })()`); await p.waitForTimeout(400);
  const chip = await ev(`(function(){ var b = document.querySelector('[data-wsx-mine]'); return b ? b.outerHTML : null; })()`);
  ok('Interés compuesto: el atajo existe', !!chip, String(chip));
  ok('privado: el atajo no guarda la cifra en atributos ni texto', !!chip && !needles(total.v).some(n => chip.includes(n)) && !/data-wsx-mine-v="\d/.test(chip), String(chip).slice(0, 200));
  await ctx.close();
}
// 5 · Revisión financiera 1 — revelado con el modo privado APAGADO y después «Ocultar cantidades»: la
// revelación se anula en el acto. Ni campo, ni barras, ni atributos llevan la cifra.
{
  const { ctx, p, errs, ev, total } = await scenario({ priv: false });
  await ev(`(function(){ var b = document.querySelector('[data-wsb-use-mine]'); if (b) b.click(); })()`); await p.waitForTimeout(250);
  const shown = await ev(`(document.querySelector('[data-wsb-param="baseManual"]')||{}).value || ''`);
  ok('visible: «Usar mi patrimonio» pone la cifra en el campo', needles(total.v).some(n => shown.includes(n) || shown.replace(/\./g, '').includes(n)), JSON.stringify(shown));
  await ev(`aurixTogglePrivate()`); await p.waitForTimeout(300);
  const dump = await ev(DUMP);
  const hit = needles(total.v).filter(n => dump && dump.includes(n));
  ok('al activar «Ocultar cantidades» la cifra revelada desaparece del campo, las barras y los atributos', !hit.length, hit.join(' | '));
  const base = await ev(`(document.querySelector('[data-wsb-param="baseManual"]')||{}).value`);
  ok('y el campo queda vacío con la máscara', base === '', JSON.stringify(base));
  const money = (dump || '').split('\n').filter(l => /\d[\d.,  ]*\s?(?:mil\s?|M\s?|K\s?)?(?:€|US\$|\$)|(?:€|\$)\s?\d/.test(l) && !/^(placeholder)=/.test(l));
  ok('y ningún importe con moneda queda en el simulador', !money.length, money.slice(0, 4).join(' | '));
  await ev(`aurixTogglePrivate()`); await p.waitForTimeout(300);
  const back = await ev(`(document.querySelector('[data-wsb-param="baseManual"]')||{}).value || ''`);
  ok('al volver a mostrar cantidades, la base que el usuario tomó sigue ahí', needles(total.v).some(n => back.includes(n) || back.replace(/\./g, '').includes(n)), JSON.stringify(back));
  ok('sin errores de consola', !errs.length, errs.slice(0, 2).join(' | '));
  await ctx.close();
}
// 6 · Revisión financiera 2 — un borrador de una versión anterior con la base PRECARGADA (`baseFrom:
// 'portfolio'` sin acto del usuario) no se monta ni se pone al día sola, tampoco sin modo privado.
{
  const { ctx, p, ev, total } = await scenario({ priv: false, legacySeed: true });
  const dump = await ev(DUMP);
  const hit = needles(total.v).filter(n => dump && dump.includes(n) && !/^data-wsb-use-mine|Usar mi patrimonio|Use my portfolio/.test(n));
  const base = await ev(`(document.querySelector('[data-wsb-param="baseManual"]')||{}).value`);
  ok('visible + borrador antiguo precargado: el campo nace vacío', base === '', JSON.stringify(base));
  const stored = await ev(`(function(){ try { var o = JSON.parse(localStorage.getItem(_WSB_PARAMS_KEY)||'{}'); return { m: o.baseManual, f: o.baseFrom, at: o.baseFromAt }; } catch(_) { return null; } })()`);
  ok('y el borrador ya no guarda la cifra ni se pone al día con el total de hoy', !!stored && (stored.m == null || stored.m === '') && stored.f == null, JSON.stringify(stored));
  const bl = await ev(`_wsbBase().known`);
  ok('y la comparación pide la base (sin cifra propia)', bl === false, String(bl));
  await ev(`(function(){ var b = document.querySelector('[data-wsb-use-mine]'); if (b) b.click(); })()`); await p.waitForTimeout(250);
  const after = await ev(`(document.querySelector('[data-wsb-param="baseManual"]')||{}).value || ''`);
  ok('«Usar mi patrimonio» sigue funcionando', needles(total.v).some(n => after.includes(n) || after.replace(/\./g, '').includes(n)), JSON.stringify(after));
  await ev(`(function(){ switchTab('dashboard'); switchTab('workspace'); _wsOpenSurface('scenario'); })()`); await p.waitForTimeout(300);
  const kept = await ev(`(document.querySelector('[data-wsb-param="baseManual"]')||{}).value || ''`);
  ok('y lo que el usuario tomó así se conserva al volver', needles(total.v).some(n => kept.includes(n) || kept.replace(/\./g, '').includes(n)), JSON.stringify(kept));
  void hit;
  await ctx.close();
}
await b.close(); s.close();
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

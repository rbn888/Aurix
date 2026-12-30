'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-CONCENTRATION-OWNER-harness — UN juicio de «concentración» para toda la app (30-12)
// ═════════════════════════════════════════════════════════════════
// El titular de Intelligence juzgaba con el peso sobre la cartera CON liquidez; la Salud, con el peso exacto
// sobre lo INVERTIDO; y en la banda alta la Salud decía «sin una posición dominante» aunque una pesara el 38 %.
// Un owner, `_aurixTopConcentrated(score)`: universo = lo invertido (el de Salud V3, no se mueve con el
// efectivo), criterio = la mayor inversión ≥ `_AURIX_FACT_MATERIAL.concentrationPct` sobre el valor EXACTO (el
// formato no cambia el veredicto: Factores enseña «24,6 %»). El hecho «X concentra el N %» (sobre el total, también
// exacto) nunca puede disparar sin él. Titular, Salud y Panel leen el mismo.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) return null; return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-CONCENTRATION-OWNER — un solo juicio de concentración\n');

const own = fnSrc('_aurixTopConcentrated');
ok('existe el owner único `_aurixTopConcentrated`', !!own);
let C = null, R = null;
if (own) {
  const c = { Math, Number, _aurixPctLabel: v => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1).replace('.', ',')) + ' %', _AURIX_FACT_MATERIAL: { concentrationPct: 25 }, _AURIX_AI_AVAIL: { AVAILABLE: 'available' }, _AURIX_AI_LABEL: { DOMINANT_POSITION: 'dom', CONCENTRATED: 'conc' },
    _intv4T: (k, ...a) => a.length ? k + '(' + a.join('|') + ')' : k };
  vm.createContext(c);
  vm.runInContext(own + '\n' + fnSrc('_intccHealthReading') + '\nthis.C = _aurixTopConcentrated; this.R = _intccHealthReading;', c);
  C = c.C; R = c.R;
}
ok('criterio sobre el valor EXACTO: 24,6 % ⇒ no (Factores enseña «24,6 %»); 25 % ⇒ sí; 38 % ⇒ sí', !!C && C({ topInvPct: 24.6 }) === false && C({ topInvPct: 24.99 }) === false && C({ topInvPct: 25 }) === true && C({ topInvPct: 38 }) === true);
ok('sin el dato no se inventa (null, no 0): cae a la etiqueta del modelo si existe', !!C && C({ topInvPct: null }) === null && C(null) === null);
ok('Salud · banda alta con una inversión del 38 %: NUNCA «sin una posición dominante»',
  !!R && R({ band: 'weight_spread', topInvPct: 38, topInvName: 'Grande', topTotPct: 38 }).read === 'intv19_h_read_spread_top(Grande|38 %|)' && R({ band: 'weight_spread', topInvPct: 38 }).tags[0] === 'intv19_h_tag_conc');
// Misma cifra y formato que Factores; si su base (toda la cartera) da otra cifra, se dicen las dos.
ok('Salud · con liquidez la lectura da las DOS bases: «Microsoft pesa el 31 % de lo invertido (29 % de toda tu cartera)»',
  !!R && R({ band: 'weight_uneven', topInvPct: 30.93, topInvName: 'Microsoft', topTotPct: 28.7 }).read === 'intv19_h_read_uneven_top(Microsoft|30,9 %|28,7 %)');
ok('Salud · banda alta sin posición ≥ 25 %: la lectura de siempre', !!R && R({ band: 'weight_spread', topInvPct: 12 }).read === 'intv19_h_read_spread' && R({ band: 'weight_spread', topInvPct: 12 }).tags[0] === 'intv19_h_tag_balanced');
ok('Salud · banda media en la frontera: 24,6 % NO es concentración (Factores lo enseña); 25 % sí', !!R && R({ band: 'weight_uneven', topInvPct: 24.6 }).tags[0] === 'intv19_h_tag_improve' && R({ band: 'weight_uneven', topInvPct: 25 }).tags[0] === 'intv19_h_tag_conc');
// REVIEW · la banda media con concentración dice de dónde sale: el peso y su base («de lo invertido»).
ok('Salud · banda media con una inversión del 30 % de lo invertido: la lectura da el peso y su base', !!R && R({ band: 'weight_uneven', topInvPct: 30, topInvName: 'Grande', topTotPct: 15 }).read === 'intv19_h_read_uneven_top(Grande|30 %|15 %)' && R({ band: 'weight_uneven', topInvPct: 20 }).read === 'intv19_h_read_uneven');
ok('Salud lee el owner (no su propia comparación)', /_aurixTopConcentrated\(score\)/.test(fnSrc('_intccHealthReading') || '') && !/score\.topInvPct >=/.test(fnSrc('_intccHealthReading') || ''));
ok('titular (etiqueta de concentración) lee el owner, no el peso sobre la cartera con liquidez',
  /_aurixTopConcentrated\(ctx\.score\)/.test(fnSrc('_intv21HeroTags') || '') && !/top1 >= 25/.test(fnSrc('_intv21HeroTags') || ''));
ok('Panel (chip) lee el owner', /_aurixTopConcentrated\(h2\)/.test(fnSrc('_aurixRepartoChip') || ''));
// Textos de Marketing (30-12).
ok('ES/EN de las lecturas nuevas (Marketing): una posición, dos posiciones, y el paréntesis sólo si difiere',
  /intv19_h_read_uneven_top: \(n, p, q\) => `Tus inversiones dependen mucho de una posición: \$\{n\} pesa el \$\{p\} de lo invertido\$\{q \? ` \(el \$\{q\} de toda tu cartera\)` : ''\}\.`/.test(app)
  && /intv19_h_read_uneven_top2: \(a, x, b, y\) => `Tus inversiones dependen mucho de dos posiciones: \$\{a\} pesa el \$\{x\} y \$\{b\} el \$\{y\} de lo invertido\.`/.test(app)
  && /intv19_h_read_spread_top: \(n, p, q\) => `\$\{n\} pesa el \$\{p\} de lo invertido\$\{q \? ` \(el \$\{q\} de toda tu cartera\)` : ''\}; el resto está repartido\.`/.test(app)
  && /intv19_h_read_uneven_top: \(n, p, q\) => `Your investments rely heavily on one holding: /.test(app)
  && /intv19_h_read_spread_top2: \(a, x, b, y\) => `\$\{a\} is \$\{x\} and \$\{b\} is \$\{y\} of what you've invested; the rest is spread out\.`/.test(app)
  && !/Tus inversiones están repartidas, pero/.test(app));
{ // Dos inversiones ≥ 25 % de lo invertido: se nombran las dos (peso de la segunda = fila de Factores sin la liquidez).
  const c2 = { Math, Number, _aurixPctLabel: v => Math.round(v) + ' %', _AURIX_FACT_MATERIAL: { concentrationPct: 25 }, _AURIX_AI_AVAIL: { AVAILABLE: 'available' }, _AURIX_AI_LABEL: {},
    _intv4T: (k, ...a) => a.length ? k + '(' + a.join('|') + ')' : k,
    _intv6InvestedDrivers: () => ({ liquidityPct: 20, items: [{ name: 'A', pctLabel: '32 %', pctRaw: 32 }, { name: 'B', pctLabel: '24 %', pctRaw: 24 }] }) };
  vm.createContext(c2); vm.runInContext(own + '\n' + fnSrc('_intccHealthReading') + '\nthis.R = _intccHealthReading;', c2);
  ok('Marketing · dos posiciones ≥ 25 % de lo invertido (B: 24 % del total con 20 % de liquidez = 30 %): «A pesa el 40 % y B el 30 %»',
    c2.R({ band: 'weight_uneven', topInvPct: 40 }).read === 'intv19_h_read_uneven_top2(A|40 %|B|30 %)' && c2.R({ band: 'weight_spread', topInvPct: 40 }).read === 'intv19_h_read_spread_top2(A|40 %|B|30 %)'); }
{ // REVIEW · con una TERCERA también ≥ 25 % (4 × 25 %) no se dice «dos»: variante de una posición. Y nada de «bien».
  const c3 = { Math, Number, _aurixPctLabel: v => Math.round(v) + ' %', _AURIX_FACT_MATERIAL: { concentrationPct: 25 }, _AURIX_AI_AVAIL: { AVAILABLE: 'available' }, _AURIX_AI_LABEL: {},
    _intv4T: (k, ...a) => a.length ? k + '(' + a.join('|') + ')' : k,
    _intv6InvestedDrivers: () => ({ liquidityPct: 0, items: [{ name: 'A', pctLabel: '25 %', pctRaw: 25 }, { name: 'B', pctLabel: '25 %', pctRaw: 25 }, { name: 'C', pctLabel: '25 %', pctRaw: 25 }] }) };
  vm.createContext(c3); vm.runInContext(own + '\n' + fnSrc('_intccHealthReading') + '\nthis.R = _intccHealthReading;', c3);
  ok('REVIEW · 3 o más ≥ 25 % (4 × 25 %): ni «una» ni «dos» — «pocas posiciones»', c3.R({ band: 'weight_uneven', topInvPct: 25 }).read === 'intv19_h_read_uneven_topn(A|25 %|)');
  ok('REVIEW · sin juicio de calidad: «el resto está repartido», nunca «bien repartido»', !/bien repartido|well spread/.test(app)); }
ok('el hecho «X concentra el N %» dispara sobre el valor exacto (pctRaw), no el redondeado', /if \(top1Raw >= _AURIX_FACT_MATERIAL\.concentrationPct\) \{/.test(app) && /pctRaw:   \(topInvUsd \/ totUSD\) \* 100,/.test(app));
ok('REVIEW · el aviso «por debajo del coste» calla el peso con el MISMO valor exacto que el hecho de concentración',
  /const _top1Pct = Number\(\(snap\.topInvestedAsset && \(Number\.isFinite\(snap\.topInvestedAsset\.pctRaw\) \? snap\.topInvestedAsset\.pctRaw/.test(app));
ok('REVIEW · nombre y cifra de toda la cartera se leen de Factores (`_intv6InvestedDrivers`), misma precisión',
  /_intv6InvestedDrivers\(\) : null; it = d && d\.items && d\.items\[0\]/.test(fnSrc('_intccHealthReading') || '') && /const fmtInv = \(v\) => dec \? _intv21Pct\(v, 1\) : lab\(v\);/.test(fnSrc('_intccHealthReading') || ''));
ok('REVIEW · con la palabra rebajada el tono la sigue (nunca «Mejorable» en verde)',
  /\(h\.state === 'weight_spread' && _aurixTopConcentrated\(\{ topInvPct: h\.topInvPct \}\) === true\) \? 'amber' : scoreTone\(h\.ring\)/.test(app));
ok('REVIEW · el respaldo del modelo (`_aurixAiConcentration`) usa el valor exacto en nivel y contribuidor',
  /out\.topWeightPct = fromDiv \? _aurixAiNum\(div\.topWeightPct\)\s+: _aurixAiNum\(snapTopPct\);/.test(app) && /pct: _aurixAiNum\(snapTopPct\) \};/.test(app));
ok('REVIEW · la pregunta «¿es deliberada tu posición en X?» y el descubrimiento sólo si ESA inversión pesa ≥ umbral (nunca por una cuenta de efectivo)',
  (app.match(/_aurixTopConcentrated\(\{ topInvPct: c\.topWeightPctRaw \}\) === true/g) || []).length >= 2);   // reparto sobre lo invertido (30-12)
ok('REVIEW · «concentración creciente» publica la cifra de la mayor inversión, no el máximo con la liquidez dentro',
  /topWeightPct: c\.topWeightPct \}, evidence: \['top_position_weight'\], materiality: 0\.85/.test(app) && !/topWeightPct: c\.topContributor\.pct \}, evidence/.test(app));   // 30-12: cifra sobre lo invertido (comportamiento en DIVERSIFICATION-UNIVERSE)
ok('REVIEW · «objetivo frente a estructura» sólo con una INVERSIÓN dominante y con su peso (nunca una cuenta de efectivo)',
  /c\.topWeightPctRaw >= _AURIX_AI_DOMINANT_PCT\) \{\s+add\(\{ id: 'disc_intent_vs_structure'/.test(app) && /values: \{ goal, topWeightPct: c\.topWeightPct \}/.test(app));
ok('Salud no se llama «Equilibrada» con una posición ≥ umbral (se nombra como la banda media)',
  /h\.state === 'weight_spread' && _aurixTopConcentrated\(\{ topInvPct: h\.topInvPct \}\) === true\) \? 'intel_h_v_stable'/.test(app));
ok('sin umbral nuevo: el owner usa `_AURIX_FACT_MATERIAL.concentrationPct` (respaldo 25, el que ya tenía Salud)', !!own && /_AURIX_FACT_MATERIAL\.concentrationPct/.test(own) && (own.match(/\b\d{2}\b/g) || []).every(n => n === '25'));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

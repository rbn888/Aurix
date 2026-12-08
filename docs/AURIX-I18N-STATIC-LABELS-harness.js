'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-I18N-STATIC-LABELS-harness — v907 · textos fijos del HTML en español con la app en inglés
// ═════════════════════════════════════════════════════════════════
// Sonda en inglés (08-12): «Cantidad resultante» y «Valor de la posición» en la vista previa de una operación,
// y «Ver composición de cartera» / «Cerrar» en atributos de accesibilidad. El diccionario estaba completo:
// faltaba la marca data-i18n* en el HTML. Esta comprobación barre TODO index.html.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
const nKey = k => (app.match(new RegExp('\\n\\s+' + k + ':\\s', 'g')) || []).length;

console.log('AURIX-I18N-STATIC-LABELS — etiquetas fijas traducibles\n');

console.log('1 — atributos en español sin marca de traducción:');
// Excepciones con dueño en código: el ojo de privacidad (lo reescribe `privHide/privShow`) y la tarjeta oculta «próximamente».
const OWNED = [/data-aurix-priv-toggle/, /data-pick="other"[^>]*hidden/];
const RX = /[áéíóúñ¿¡]|\b(Ver|Cerrar|Abrir|Añadir|Buscar|Volver|Guardar|Editar|Eliminar|Cancelar|Mostrar|Ocultar|de|del|tu|tus|para|con)\b/;
const bad = [];
for (const m of html.matchAll(/<[a-zA-Z][^>]*>/g)) {
  const tag = m[0]; if (OWNED.some(r => r.test(tag))) continue;
  for (const [a, k] of [['aria-label', 'data-i18n-aria'], ['title', 'data-i18n-title'], ['placeholder', 'data-i18n-ph']]) {
    const v = (tag.match(new RegExp('\\s' + a + '="([^"]*)"')) || [])[1];
    if (v && RX.test(v) && !tag.includes(k)) bad.push(a + '="' + v + '"');
  }
}
ok('ningún aria-label/title/placeholder en español queda fijo', bad.length === 0, bad.join(' · '));

console.log('\n2 — los casos de la sonda:');
for (const [id, attr, key] of [['txAfterQtyLabel', 'data-i18n', 'txQtyAfter'], ['txAfterValLabel', 'data-i18n', 'txValueAfter'],
                               ['microCompositionDonut', 'data-i18n-aria', 'compositionOpen'], ['microCompositionDonut', 'data-i18n-title', 'compositionOpen'],
                               ['globalSearchClose', 'data-i18n-aria', 'ariaCloseModal'], ['compositionClose', 'data-i18n-aria', 'ariaCloseModal']]) {
  const tag = (html.match(new RegExp('<[^>]*id="' + id + '"[^>]*>')) || [''])[0];
  ok(id + ' lleva ' + attr + '="' + key + '"', tag.includes(attr + '="' + key + '"'));
  ok(key + ' existe en ES y EN', nKey(key) === 2, String(nKey(key)));
}
ok('compositionOpen en inglés', /compositionOpen:\s+'View portfolio composition'/.test(app));

console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

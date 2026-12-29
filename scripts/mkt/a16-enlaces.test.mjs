// A16 · 16D — enlace contextual al terminar el cálculo (página GENERADA): una continuación HTML normal, canónica, sin UTM ni cifras.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const L = p => new URL('../../landing' + p + 'index.html', import.meta.url);
const CASOS = (process.env.A16_ENLACES || 'deudas').split(',');
const TODOS = {
  deudas: ['/herramientas/calculadoras/bola-de-nieve-o-avalancha/', 'Organiza el pago de tus deudas mes a mes', '/herramientas/plantillas/plan-pagar-deudas/'],
  autonomia: ['/herramientas/calculadoras/meses-de-autonomia/', 'Prepara tu fondo de emergencia', '/herramientas/plantillas/fondo-de-emergencia/'],
  vivienda: ['/es/calculadoras/gastos-compra-vivienda/', 'Revisa los gastos antes de comprar', '/herramientas/plantillas/checklist-compra-vivienda/'],
};
for (const k of CASOS) {
  const [origen, texto, destino] = TODOS[k];
  test(`${k}: «${texto}» justo tras el cálculo, hacia ${destino}`, () => {
    const html = readFileSync(L(origen), 'utf8');
    const m = html.match(/<section class="panel continua"[^>]*>[\s\S]*?<\/section>/);
    assert.ok(m, 'no hay continuación tras el cálculo');
    assert.ok(m[0].includes(`<a class="action" href="${destino}">${texto} →</a>`), m[0].slice(0, 300));
    assert.ok(!/utm_|\?/.test(m[0].match(/href="([^"]+)"/)[1]), 'el enlace lleva parámetros');
    assert.ok(html.indexOf('panel continua') < html.indexOf('class="cta-aurix') || !html.includes('class="cta-aurix'), 'la continuación va antes de la tarjeta de Aurix');
    assert.ok(existsSync(L(destino)), 'el destino no existe');
    assert.match(readFileSync(L(destino), 'utf8'), new RegExp(`<link rel="canonical" href="https://aurixsystem.io${destino}">`));
  });
}

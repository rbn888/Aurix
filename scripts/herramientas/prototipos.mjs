// A08-06 · PROTOTIPOS: fichas que NO entran en el catálogo, el sitemap ni la web publicada hasta que Marketing apruebe
// publicarlas. Se construyen en local con scripts/herramientas/prototipo.mjs (docs/marketing/prototipos/<slug>/).
import {herramienta as ficha, dinero} from './modelo.mjs';

const tipo = (nombre, ejemplo) => [nombre, ejemplo, 0.000001, 1e9, 0.000001];

// Efecto divisa de UNA posición en moneda extranjera, sin aportaciones ni ventas. Convenio: el precio se mide al tipo
// inicial y el cambio de divisa sobre el saldo final (la interacción se asigna al cambio). Con tipo constante, el efecto
// divisa es cero. No confunde moneda de cotización con exposición económica: sólo convierte importes.
export const efectoDivisa = ficha(['X1'], 'efecto-divisa-inversion', 'Efecto divisa en una inversión', 'Inversión',
  'Separa cuánto de tu resultado viene del precio de la inversión y cuánto del tipo de cambio, para entender por qué puedes ganar en dólares y perder en euros.',
  'Valor en tu moneda = valor en la moneda de la inversión × tipo de cambio (unidades de tu moneda por 1 unidad extranjera, por ejemplo 1 USD = 0,95 EUR). Efecto del precio = (valor final − valor inicial) × tipo inicial. Efecto del tipo de cambio = valor final × (tipo final − tipo inicial). Los dos suman el resultado en tu moneda. Ejemplo: 1.000 USD pasan a 1.100 USD y cada dólar pasa de 0,95 a 0,85 EUR: de 950 € a 935 €. +10 % en dólares y −1,58 % en euros: +95 € por el precio y −110 € por el cambio, −15 € en total. Los porcentajes no se suman. Versión simplificada: una sola posición, sin aportaciones, ventas, dividendos, comisiones, impuestos ni coberturas; con flujos de dinero no es aplicable.',
  ['Investor.gov · Riesgo de divisa', 'https://www.investor.gov/introduction-investing/investing-basics/glossary/currency-risk'],
  [dinero('Valor inicial en la moneda de la inversión', 1000, 0.01), dinero('Valor final en la moneda de la inversión', 1100),
    tipo('Tipo de cambio al empezar', 0.95), tipo('Tipo de cambio al final', 0.85)],
  (inicial, final, t0, t1) => {
    if (!(inicial > 0) || !(t0 > 0) || !(t1 > 0)) throw new Error('El valor inicial y los dos tipos de cambio deben ser mayores que cero.');
    const precio = (final - inicial) * t0, cambio = final * (t1 - t0), resultado = final * t1 - inicial * t0;
    return [['Resultado en tu moneda', resultado, 'dinero'],
      ['Valor inicial en tu moneda', inicial * t0, 'dinero'],
      ['Por el precio, al tipo de cambio inicial', precio, 'dinero'],
      ['Por el tipo de cambio, sobre el valor final', cambio, 'dinero'],
      ['Valor final en tu moneda', final * t1, 'dinero'],
      ['Resultado en la moneda de la inversión', 100 * (final / inicial - 1), '%'],
      ['Resultado en tu moneda (%)', 100 * (final * t1 / (inicial * t0) - 1), '%']];
  });

export default [efectoDivisa];

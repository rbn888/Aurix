// Vista previa del BORRADOR del informe mensual con DATOS DE EJEMPLO (persona ficticia «Lucía»).
// node email/monthly/preview.mjs <carpeta-salida>  →  informe-mes-bueno.html · informe-mes-correccion.html
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { render } from './aurix-monthly-report.mjs';

const out = process.argv[2] || '.';
mkdirSync(out, { recursive: true });
const common = {
  lang: 'es', year: 2026, draftBanner: 'BORRADOR · datos de ejemplo de una persona ficticia',
  labels: { eyebrow: 'Tu informe mensual', money: 'Cómo ha ido tu dinero', movers: 'Tus activos del mes', alloc: 'Tu reparto',
    acts: 'Tus decisiones', cash: 'Tu liquidez', note: 'La nota del mes' },
  moversNote: 'Variación del precio en el mes, en la moneda de cada activo; no mide tu rentabilidad.',
  greeting: 'Hola, Lucía:', cta: 'Ver mi informe en Aurix', ctaUrl: 'https://app.aurixsystem.io', team: 'El equipo de Aurix',
  legal: 'Este informe describe tu cartera con los datos que registras en Aurix. No es asesoramiento financiero ni una recomendación de inversión. La rentabilidad del mes se calcula sin contar tus aportaciones ni tus retiradas.',
  unsubscribe: 'No quiero recibir este informe por correo', unsubscribeUrl: 'https://app.aurixsystem.io',
};

const good = Object.assign({}, common, {
  subject: 'Tu informe de diciembre', preheader: 'Un buen mes: +2,4 % y 1.500 € aportados. Te lo cuento.',
  title: 'Diciembre, un buen mes para tu patrimonio', period: 'Del 27 de noviembre al 26 de diciembre',
  intro: ['Diciembre ha sido un buen mes. Tus inversiones han rendido un 2,4 % y, además, has seguido construyendo: este mes aportaste 1.500 €.',
    'Te cuento cómo ha ido, con calma y con tus números.'],
  kpis: [{ label: 'Patrimonio hoy', value: '33.480 €', sub: '+2.230 € desde el 27 de noviembre' },
    { label: 'Rentabilidad del mes', value: '+2,4 %', sub: 'Sin contar lo que aportas', color: '#6FD6A0' },
    { label: 'Aportado', value: '1.500 €', sub: 'Tercer mes seguido' }],
  ledger: [{ label: 'Al empezar, el 27 de noviembre', value: '31.250 €' }, { label: 'Lo que aportaste', value: '+1.500 €' },
    { label: 'Al acabar, el 26 de diciembre', value: '33.480 €' },
    { label: 'Rentabilidad del mes, sin tus aportaciones', value: '+2,4 %', color: '#6FD6A0', strong: true }],
  money: ['Aportaste 1.500 € y, descontando esa aportación, tus inversiones rindieron un 2,4 %. Esa es la cifra que de verdad mide cómo se ha comportado tu dinero invertido.'],
  movers: [{ name: 'Bitcoin', ticker: 'BTC', pct: '+12,3 %', pctN: 1 }, { name: 'Apple', ticker: 'AAPL', pct: '+4,1 %', pctN: 1 },
    { name: 'Tesla', ticker: 'TSLA', pct: '−8,2 %', pctN: -1 }],
  moversText: 'El precio de Bitcoin fue el que más subió este mes y el de Tesla, el que más corrigió. Es lo habitual: las criptomonedas y las tecnológicas son las que más se mueven, en los dos sentidos. Por eso un mes, bueno o malo, dice poco por sí solo.',
  alloc: [{ label: 'Bolsa', a: '38,2 %', b: '44,6 %', bn: 44.6 }, { label: 'Cripto', a: '30,1 %', b: '31,0 %', bn: 31 },
    { label: 'Fondos y ETF', a: '19,6 %', b: '15,4 %', bn: 15.4 }, { label: 'Liquidez', a: '12,1 %', b: '9,0 %', bn: 9 }],
  allocText: 'La bolsa es la que más peso gana este mes; la liquidez, la que más pierde.',
  acts: ['Incorporaste Nvidia a tu cartera.', 'Reforzaste tus posiciones en Microsoft y en el MSCI World.', 'Confirmaste tus dos aportaciones periódicas.'],
  cash: 'Tienes 3.010 € en liquidez, el 9 % de tu patrimonio (a finales de noviembre era el 12 %): la parte que no está invertida.',
  note: ['Un mes así se disfruta, pero lo que de verdad construye un patrimonio es la constancia: llevas tres meses seguidos aportando, y eso pesa más que cualquier mes, bueno o malo.',
    'Seguimos el mes que viene.'],
  signoff: 'Hasta el próximo informe, el 27 de enero.',
});

const down = Object.assign({}, common, {
  subject: 'Tu informe de noviembre', preheader: 'Un mes de corrección: −3,1 %. Te cuento qué ha pasado, con calma.',
  title: 'Noviembre, un mes de corrección', period: 'Del 27 de octubre al 26 de noviembre',
  intro: ['Noviembre ha sido un mes de corrección para tu cartera. Tus inversiones han cedido un 3,1 %, sobre todo por su parte más volátil: las criptomonedas.',
    'Antes de nada, algo de contexto: los mercados suben y bajan, y un mes de retroceso forma parte de invertir. Te cuento qué ha pasado con tus números.'],
  kpis: [{ label: 'Patrimonio hoy', value: '30.120 €', sub: '−1.130 € desde el 27 de octubre' },
    { label: 'Rentabilidad del mes', value: '−3,1 %', sub: 'Sin contar lo que aportas', color: '#FF9A85' },
    { label: 'Liquidez', value: '4.200 €', sub: 'El 14 % de tu patrimonio' }],
  ledger: [{ label: 'Al empezar, el 27 de octubre', value: '31.250 €' }, { label: 'Aportaciones y retiradas', value: 'Ninguna' },
    { label: 'Al acabar, el 26 de noviembre', value: '30.120 €' },
    { label: 'Rentabilidad del mes, sin tus aportaciones', value: '−3,1 %', color: '#FF9A85', strong: true }],
  money: ['No moviste dinero este mes, así que el cambio refleja solo cómo se comportaron tus inversiones.'],
  movers: [{ name: 'Bitcoin', ticker: 'BTC', pct: '−14,8 %', pctN: -1 }, { name: 'Ethereum', ticker: 'ETH', pct: '−11,2 %', pctN: -1 },
    { name: 'iShares MSCI World', ticker: 'IWDA', pct: '+1,3 %', pctN: 1 }],
  moversText: 'La corrección vino sobre todo de la cripto: el precio de Bitcoin y el de Ethereum fueron los que más cayeron. En cambio, el MSCI World cerró el mes en positivo. No todos tus activos se mueven a la vez, y eso se nota en meses como este.',
  alloc: [{ label: 'Bolsa', a: '38,0 %', b: '39,8 %', bn: 39.8 }, { label: 'Cripto', a: '34,0 %', b: '30,5 %', bn: 30.5 },
    { label: 'Fondos y ETF', a: '15,0 %', b: '15,7 %', bn: 15.7 }, { label: 'Liquidez', a: '13,0 %', b: '14,0 %', bn: 14 }],
  allocText: 'Con la caída de la cripto, su peso baja del 34 % al 30,5 %. No hiciste ninguna operación: es el propio mercado el que ha movido tu reparto.',
  acts: ['No hiciste operaciones este mes: dejaste que tu cartera trabajara sola.'],
  cash: 'Tienes 4.200 € en liquidez, el 14 % de tu patrimonio: la parte que no está invertida.',
  note: ['Los meses de corrección incomodan, pero son parte del camino. Tu reparto sigue siendo el que tú elegiste y tu liquidez sigue intacta.',
    'Aurix no te dice qué hacer: te cuenta lo que ha pasado para que decidas con calma.'],
  signoff: 'Hasta el próximo informe, el 27 de diciembre.',
});

writeFileSync(join(out, 'informe-mes-bueno.html'), render(good));
writeFileSync(join(out, 'informe-mes-correccion.html'), render(down));
console.log('ok', out);

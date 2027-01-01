import {mkdirSync, readFileSync, writeFileSync, existsSync, rmSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import comunes from './patrimonio.mjs';
import guias from './guias.mjs';
import educacion from './educacion.mjs';
import adicionales from './adicionales.mjs';
import espana from './espana.mjs';
import regiones from './regiones.mjs';
import plantillas from './plantillas.mjs';
import interactivas from './interactivas.mjs';
import cartera from './cartera.mjs';
import organica10 from './organica10.mjs';
import aportaciones, {csvEjemplo} from './aportaciones.mjs';
import twr from './twr.mjs';
import {aplicarEjemplos} from './ejemplos-a25.mjs';
import {ayudaDe, esOpcional, partirEtiqueta, etiquetaDe} from './ayudas.mjs';
import {mostrar, veredicto} from '../../landing/herramientas/assets/calculo.mjs';
import {h as ayudasTabla, resultadoHtml, veredictoHtml} from '../../landing/herramientas/assets/tabla.mjs';

const landing = fileURLToPath(new URL('../../landing/', import.meta.url));
const dominio = 'https://aurixsystem.io';
const hub = '/herramientas/';
const assets = hub + 'assets/';
const metodologia = hub + 'metodologia/';
const paises = {ES:'España', MX:'México', CO:'Colombia', CL:'Chile', AR:'Argentina', PE:'Perú'};
const tipos = {calculadoras:'Calculadoras', comparar:'Comparadores', fiscalidad:'Fiscalidad e indicadores', conversores:'Conversores y diagnósticos', guias:'Guías', plantillas:'Plantillas'};
// AUR-036 · Publicación por fases: las fichas RETENIDAS no se generan (ni página, ni sitemap, ni enlaces hacia ellas).
// Vaciar el conjunto publica la fase siguiente. Un enlace contextual hacia una ficha retenida se omite; hacia una
// inexistente, sigue siendo un error.
const RETENIDAS = new Set();
const todas = [...comunes, ...interactivas, ...cartera, ...organica10, ...aportaciones, ...twr, ...guias, ...educacion, ...espana, ...regiones, ...plantillas, ...adicionales];
aplicarEjemplos(todas);   // A25 · ejemplo reproducible y límite en 6 páginas (paquete A)
const retenidosIds = new Set(todas.filter(p => RETENIDAS.has(p.slug)).flatMap(p => p.ids));
const catalogo = todas.filter(p => !RETENIDAS.has(p.slug));
const rutas = new Set();
const porId = new Map();
const esc = valor => String(valor).replace(/(\d) %/g, '$1\u00a0%').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const enlace = (url, texto) => '<a href="' + esc(url) + '">' + esc(texto) + '</a>';
const indiceDe = p => p.pais ? '/' + p.pais.toLowerCase() + '/' : hub;
const etiquetaPais = p => paises[p.pais] || 'Todos los países';
const idiomaDe = p => p.pais ? 'es-' + p.pais : 'es';
const tipoDe = p => p.tipo || (p.descarga ? 'plantillas' : ({D:'comparar', F:'fiscalidad', E:'conversores', G:'guias'}[p.ids[0][0]] || (p.calcular ? 'calculadoras' : 'guias')));
const rutaDe = p => indiceDe(p) + tipoDe(p) + '/' + p.slug + '/';
// Medición A · «página de resultado» de cada herramienta que calcula (ver landing/herramientas/assets/medicion.mjs).
const medirDe = p => hub + 'r/' + p.slug + (p.pais ? '-' + String(p.pais).toLowerCase() : '') + '/';
const medibles = new Map();
const agrupar = (lista, clave) => {
  const grupos = new Map();
  for (const p of lista) {
    const k = clave(p);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(p);
  }
  return grupos;
};

for (const p of catalogo) {
  if (!p.titulo || !p.resumen || !p.metodo || !p.grupo || !p.ids.length || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug)) throw Error('Ficha incompleta: ' + p.slug);
  if (p.pais && !paises[p.pais]) throw Error('País: ' + p.pais);
  for (const id of p.ids) {
    if (porId.has(id)) throw Error('Idea duplicada: ' + id);
    porId.set(id,p);
  }
}

function guardar(ruta, contenido) {
  if (rutas.has(ruta)) throw Error('URL duplicada: ' + ruta);
  rutas.add(ruta);
  const destino = join(landing, ruta, 'index.html');
  if (existsSync(destino) && !readFileSync(destino,'utf8').includes('<!-- generado: herramientas -->')) throw Error('Conflicto con página existente: ' + ruta);
  mkdirSync(dirname(destino), {recursive:true});
  writeFileSync(destino, contenido);
}

// La descripción para buscadores se ajusta a 70-160 caracteres sin tocar el resumen visible.
// Familias del embudo: deciden QUÉ mensaje de Aurix acompaña a cada recurso. No afectan al SEO.
const FAMILIAS = {
  a: new Set('meses-de-autonomia gastos-irregulares-anuales calendario-vencimientos interes-compuesto ahorro-mensual-para-una-meta fondo-de-emergencia tasa-de-ahorro capital-jubilacion aportacion-mensual-fondo-indexado regla-del-72 regla-del-4 interes-simple-vs-compuesto dinero-parado-inflacion proyeccion-ahorro-afore pension-jubilacion-2026 control-gastos-mensuales ingresos-y-gastos-personales presupuesto-50-30-20 ahorrar-en-soles-o-dolares'.split(' ')),
  b: new Set('twr-frente-a-tir rentabilidad-cartera-aportaciones rebalanceo-varias-posiciones concentracion-cartera que-movio-tu-cartera comision-compras-periodicas solapamiento-fondos exposicion-indirecta peso-inversion-cartera sumar-mismo-etf-dos-brokeres rebalanceo-dos-activos patrimonio-neto patrimonio-neto-personal msci-world-sp500 fondo-indexado-o-etf comparar-comisiones-brokers coste-comision-fondo aurix-excel-kubera-getquin comisiones-brokers-apps-inversion-latinoamerica registro-dividendos'.split(' ')),
  c: new Set('control-multibroker seguimiento-inversiones-excel efecto-divisa-inversion recuperar-una-caida diario-decisiones-inversion cierre-mensual-cartera rentabilidad-real rentabilidad-anualizada precio-medio-compra dividendo-bruto-neto dividendos-estados-unidos-w8ben ganancia-venta-acciones-fondos isr-dividendos-y-acciones-en-bolsa retencion-dividendos-persona-natural ganancia-acciones-articulo-107-2026-2027 rendimiento-cedears-pesos-dolares intereses-netos-deposito rentabilidad-letras-tesoro letra-deposito-cuenta-remunerada tin-tae-cuenta-remunerada rendimiento-cetes cetes-pagare-cuenta-rendimiento rendimiento-cdt cdt-o-cuenta-de-ahorros plazo-fijo-tradicional-o-uva deposito-a-plazo-uf-o-pesos deposito-o-fondo-mutuo interes-deposito-a-plazo garantia-depositos-plazo-fijo impuesto-intereses-depositos-renta-segunda retencion-isr-intereses-capital retencion-rendimientos-uvt-2026'.split(' '))
};
const PRESTAMOS = /hipotec|prestamo|credito|coche|renting|revolving|bola-de-nieve|alquil|vivienda|tae-prestamo|tcea|cat-credito|cae-credito|cuotas-sin|ratio-endeudamiento|plan-pagar-deudas|limites-tae|tir-vs-tin|diferencia-tin|convertir-(tin|tna|tea)|tasa-mensual|itp-|refinanciacion|precalificacion|que-es-ter/;
const familiaDe = slug => ['a','b','c'].find(f => FAMILIAS[f].has(slug)) || (PRESTAMOS.test(slug) ? 'd' : 'e');
const CTA = {
  // A08-03 · «guardar» sólo donde hay un guardado real: los planes y préstamos se guardan en Workspace, que es Premium,
  // y las cifras de la página pública no viajan a la app. Se dice así.
  a: ['Lleva tu plan a Workspace', 'Con Premium creas tu plan con tus números, lo guardas en tu cuenta y lo ajustas cuando cambien. Prueba Premium 30 días y cancela cuando quieras.', 'Conocer Workspace'],
  b: ['Ahora, con tu cartera real', 'Añade tus inversiones y Aurix te dice cómo está repartido tu dinero y de qué posiciones depende. Gratis.', 'Ver mi reparto'],
  c: ['Sigue tu patrimonio sin hojas de cálculo', 'Aurix actualiza los precios y construye tu historial desde el día que añades tus inversiones. Gratis.', 'Empezar gratis'],
  d: ['Organiza tus préstamos en Workspace', 'Con Premium guardas tus préstamos en tu cuenta y comparas escenarios cuando quieras. Las cifras de esta página se quedan aquí. Prueba Premium 30 días y cancela cuando quieras.', 'Conocer Workspace'],
  e: ['Todo tu patrimonio, en un solo sitio', 'Acciones, ETF, fondos, cripto, inmuebles y liquidez, con precios actualizados. Gratis para empezar.', 'Crear cuenta gratis']
};
// Los enlaces a la app pasan por /herramientas/ir/<slug>/: una página mínima que cuenta el clic (pageview, gratis en Vercel Hobby) y redirige con la atribución intacta.
const destinoApp = slug => 'https://app.aurixsystem.io/login.html?lang=es&utm_source=herramientas&utm_medium=referral&utm_content=' + slug + (slug === 'hub' ? '' : '&from=' + slug);
const irA = slug => hub + 'ir/' + slug + '/';
const redirecciones = new Set();
function redireccion(slug) {
  if (redirecciones.has(slug)) return;
  redirecciones.add(slug);
  const destino = destinoApp(slug);
  const dir = join(landing, hub, 'ir', slug);
  mkdirSync(dir, {recursive: true});
  writeFileSync(join(dir, 'index.html'), `<!doctype html>
<!-- generado: herramientas -->
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Abriendo Aurix</title>
<meta http-equiv="refresh" content="2;url=${esc(destino)}">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#080e19;color:#cbd5e1;font:16px/1.5 system-ui,sans-serif}a{color:#93c5fd}</style>
<script defer src="/_vercel/insights/script.js"></script></head>
<body><p>Abriendo Aurix… <a href="${esc(destino)}">Continuar</a></p>
<script>(function(){var d=${JSON.stringify(destino)};try{var q=new URLSearchParams(location.search),c=function(v){if(/[@:\/]/.test(String(v||'')))return null;v=String(v||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,40);return v||null},s=c(q.get('utm_source'));if(s&&s!=='herramientas'){var u=new URL(d);u.searchParams.set('utm_source',s);['medium','campaign','content'].forEach(function(k){var v=c(q.get('utm_'+k));if(v)u.searchParams.set('utm_'+k,v);else u.searchParams.delete('utm_'+k)});u.searchParams.set('via','herramientas');d=u.toString()}}catch(e){}setTimeout(function(){location.replace(d)},450)})();</script></body></html>
`);
}

function descripcionMeta(t) {
  if (t.length < 90) return t + ' Con ejemplo, método y fuentes.';
  if (t.length <= 160) return t;
  let o = '';
  for (const f of t.match(/[^.!?]+[.!?]+/g) || []) { if ((o + f).trim().length > 158) break; o += f; }
  o = o.trim();
  if (o.length >= 100) return o;
  const corte = t.slice(0, 157);
  return corte.slice(0, corte.lastIndexOf(' ')) + '…';
}

function pagina({ruta, titulo, resumen, idioma='es', migas, cuerpo, schema='WebPage', script='', seo=titulo, alternas='', ir='hub', tituloSeo=null, descripcion=null, estilos=''}) {
  redireccion(ir);
  const url = dominio + ruta;
  const meta = descripcion || descripcionMeta(resumen);
  const objetos = [
    {'@type':schema,'@id':url,url,name:titulo,description:meta,inLanguage:idioma},
    {'@type':'BreadcrumbList',itemListElement:migas.map(([nombre,path],i) => ({'@type':'ListItem',position:i+1,name:nombre,item:dominio+path}))}
  ];
  if (schema === 'WebApplication') Object.assign(objetos[0],{applicationCategory:'FinanceApplication',operatingSystem:'Web',offers:{'@type':'Offer',price:'0',priceCurrency:'EUR'}});
  if (schema === 'Article') Object.assign(objetos[0],{headline:titulo,author:{'@type':'Organization',name:'Aurix',url:dominio}});
  const miga = migas.slice(0,-1).map(([nombre,path])=>enlace(path,nombre)).concat('<span aria-current="page">'+esc(migas.at(-1)[0])+'</span>').join('<span aria-hidden="true">/</span>');
  const graph = JSON.stringify({'@context':'https://schema.org','@graph':objetos}).replace(/</g,'\\u003c');
  guardar(ruta,`<!doctype html>
<!-- generado: herramientas -->
<html lang="${esc(idioma)}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(tituloSeo || (seo.length <= 52 ? seo + ' | Aurix' : seo))}</title>
<meta name="description" content="${esc(meta)}"><link rel="canonical" href="${url}">
${alternas}
<meta name="theme-color" content="#080e19"><link rel="icon" href="/icon.svg" type="image/svg+xml">
<meta property="og:site_name" content="Aurix"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(meta)}">
<meta property="og:url" content="${url}"><meta property="og:type" content="${schema==='Article'?'article':'website'}"><meta property="og:image" content="${dominio}/og-aurix-v3-es.png"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="${assets}recursos.css">${estilos}
<script type="application/ld+json">${graph}</script>
<script defer src="/_vercel/insights/script.js"></script>
</head>
<body><a class="skip" href="#contenido">Saltar al contenido</a>
<header><div class="wrap top"><a class="brand" href="/" aria-label="Aurix, página principal">AURIX</a><nav class="top-r" aria-label="Principal">${enlace(hub,'Herramientas financieras')}<a class="top-cta" href="${irA(ir)}">Probar Aurix</a></nav></div></header>
<main id="contenido" class="wrap"><div class="intro"><nav class="crumbs" aria-label="Ruta de navegación">${miga}</nav><h1>${esc(titulo)}</h1><p class="lead">${esc(resumen)}</p></div>
${cuerpo}
</main>
<footer><div class="wrap"><a class="brand" href="/">AURIX</a>${enlace(metodologia,'Metodología y fuentes')}${enlace('https://app.aurixsystem.io/privacy.html?lang=es','Privacidad')}${enlace('https://app.aurixsystem.io/support.html?lang=es','Contacto')}</div></footer>
${script}
<script>/* Org. 10 · si la imagen de la tarjeta no carga, la tarjeta se queda en una columna (sin marco vacío) */document.querySelectorAll('.cta-img img').forEach(function(i){var f=function(){var c=i.closest('.cta-aurix');if(c)c.classList.add('sin-img')};i.addEventListener('error',f);if(i.complete&&i.getAttribute('src')&&!i.naturalWidth&&i.offsetParent)f()});</script>
<script>/* AUR-008 · la campaña de origen (utm_*) acompaña a los enlaces internos sin guardarse en el dispositivo */(function(){try{var q=new URLSearchParams(location.search),p=[];['utm_source','utm_medium','utm_campaign','utm_content'].forEach(function(n){var r=String(q.get(n)||'');if(/[@:\/]/.test(r))return;var v=r.toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,40);if(v)p.push(n+'='+v)});if(!p.length)return;document.querySelectorAll('a[href^="/"]').forEach(function(a){var h=a.getAttribute('href');a.setAttribute('href',h+(h.indexOf('?')<0?'?':'&')+p.join('&'))})}catch(e){}})();</script>
</body></html>
`);
}

// Comparadores de dos o tres opciones: el veredicto sólo reordena filas ya calculadas.
const comparadores = {
  'alquilar-o-comprar': {filas:[0,1], nombres:['comprar','alquilar'], mejor:'menor'},
  'coste-total-dos-prestamos': {filas:[0,1], nombres:['la oferta A','la oferta B'], mejor:'menor'},
  'coche-financiado-o-contado': {filas:[0,1], nombres:['financiar','pagar al contado'], mejor:'menor'},
  'coche-electrico-o-gasolina': {filas:[0,1], nombres:['el coche eléctrico','el de combustión'], mejor:'menor'},
  'renting-o-compra': {filas:[0,1], nombres:['comprar','el renting'], mejor:'menor', sufijo:' al mes de uso'},
  'fondo-indexado-o-etf': {filas:[0,1], nombres:['el fondo','el ETF'], mejor:'menor', sufijo:' al año'},
  'hipoteca-fija-o-variable': {filas:[0,1], nombres:['la hipoteca fija','la hipoteca variable'], mejor:'menor', sufijo:' al mes'},
  'bola-de-nieve-o-avalancha': {filas:[0,1], nombres:['la avalancha','la bola de nieve'], mejor:'menor', complemento:' en intereses'},
  'cuotas-sin-interes-o-contado': {filas:[0,1], nombres:['pagar en cuotas','pagar al contado'], mejor:'menor'},
  'cetes-pagare-cuenta-rendimiento': {filas:[0,1,2], nombres:['los CETES','el pagaré','la cuenta'], mejor:'mayor'},
  'letra-deposito-cuenta-remunerada': {filas:[0,1,2], nombres:['las Letras','el depósito','la cuenta'], mejor:'mayor'},
  'cdt-o-cuenta-de-ahorros': {filas:[0,1], nombres:['el CDT','la cuenta de ahorros'], mejor:'mayor'},
  'plazo-fijo-tradicional-o-uva': {filas:[0,1], nombres:['el plazo fijo tradicional','el plazo fijo UVA'], mejor:'mayor'},
  'deposito-a-plazo-uf-o-pesos': {filas:[0,1], nombres:['el depósito en pesos','el depósito en UF'], mejor:'mayor'},
  'deposito-o-fondo-mutuo': {filas:[0,1], nombres:['el depósito','el fondo mutuo'], mejor:'mayor'},
  'ahorrar-en-soles-o-dolares': {filas:[0,1], nombres:['el depósito en soles','el depósito en dólares'], mejor:'mayor'},
  // Org. 10 · la misma aportación anual en 12 o en 4 compras.
  'comision-compras-periodicas': {filas:[0,1], nombres:['comprar cada mes','comprar cada trimestre'], mejor:'menor', complemento:' en comisiones', sufijo:' al año'}
};
for (const [slug, d] of Object.entries(comparadores)) {
  const p = catalogo.find(q=>q.slug===slug);
  if (!p?.calcular) throw Error('Comparador sin calculadora: '+slug);
  const filas = p.calcular(...p.campos.map(valorDe));
  if (d.nombres.length !== d.filas.length || d.filas.some(i=>!filas[i]) || new Set(d.filas.map(i=>filas[i][2])).size !== 1) throw Error('Comparador incoherente: '+slug);
}

// Pestaña más corta (≤ 60 caracteres, Google corta a partir de ~65) para páginas cuyo H1 es largo; el H1 no cambia.
const TITULO_CORTO = {
  'tasa-usura-consumo-diciembre-2026': 'Tasa de usura en Colombia: diciembre 2026 y enero 2027 | Aurix',   // A25 · enero: Res. SFC 2148
  'retencion-rendimientos-uvt-2026': 'Retención sobre rendimientos y UVT 2027 en Colombia | Aurix',   // 31-12 · UVT 2027 (URL igual)
  'retencion-dividendos-persona-natural': 'Retención de dividendos en Colombia: personas naturales',
  'ganancias-renta-financiera-personas-humanas': 'Ganancias y renta financiera en Argentina 2026 | Aurix',
  'presupuesto-con-precalificacion-infonavit-fovissste': 'Presupuesto de vivienda con Infonavit o FOVISSSTE | Aurix',
  'convertir-tea-a-tem': 'Convertir TEA a TEM en Perú: tasa efectiva mensual | Aurix',   // A22 · antes 38 caracteres
  // A23 · títulos a partir de las consultas reales de Search Console (14–28 dic 2026, filtradas por URL).
  'uit-y-remuneracion-minima-2026': 'Remuneración mínima vital (RMV) y UIT 2027 en Perú | Aurix',   // «rmv diciembre 2026»
  'prima-de-servicios-y-cesantias': 'Calculadora de prima, cesantías e intereses en Colombia | Aurix',   // «calculadora de cesantías (e intereses)»
  'cae-credito-consumo': 'Calculadora de CAE (carga anual equivalente) en Chile | Aurix',   // «simulador cae» también es el Crédito con Aval del Estado
  'cuota-credito-vehiculo-colombia': 'Simulador de crédito de vehículo nuevo o usado en Colombia',   // «simulador crédito vehículo usado»
  'credito-automotriz-mexico': 'Simulador y cotizador de crédito automotriz en México | Aurix',   // «cotizador crédito automotriz»
  'credito-hipotecario-mexico': 'Simulador de crédito hipotecario en México | Aurix',   // «simulador credito hipotecario mexico»
  'cdt-o-cuenta-de-ahorros': 'CDT o cuenta de ahorros: qué es un CDT y qué rinde más | Aurix',   // A24 · «cdt que es» (29 impresiones, posición 7,9)
  'gratificacion-y-cts-peru': 'Calculadora de CTS y gratificación en Perú | Aurix',   // A24 · «calculo cts online»
  'coche-segun-sueldo': 'Qué coche puedo comprar según mi sueldo: calculadora | Aurix',   // A23 · autocompletado: «qué coche puedo comprar», «calculadora coche según sueldo»   // A23 · «uit 2027» es lo más buscado
};
// A22 · plan orgánico, punto 1: páginas en la primera página de Google (posición 7–10, 14–19 dic) sin clics. Solo cambia
// lo que se ve en el resultado de búsqueda (descripción y, en una, el título); el texto visible de la página no cambia.
// Cada frase dice lo que la herramienta pide y devuelve de verdad. Los pilotos A13 (4x1000, depósito a plazo) no están.
const DESCRIPCION = {
  'twr-frente-a-tir': 'Compara la rentabilidad ponderada por el tiempo (TWR), la que publica un fondo, con tu TIR personal con los mismos movimientos. Con ejemplo y sin registro.',
  'rentabilidad-cartera-aportaciones': 'Calcula tu rentabilidad anual con aportaciones y retiradas en distintas fechas, como TIR.NO.PER de Excel. Con ejemplo, método y sin registro.',
  'cae-credito-consumo': 'Calcula la CAE y el costo total de tu crédito de consumo con el monto líquido, la cuota y el número de cuotas. Gratis, sin registrarte y con ejemplo.',
  'tcea-prestamo-cuotas-fijas': 'Calcula la TCEA de tu préstamo con el monto neto, la cuota del cronograma y el número de cuotas, y entiende en qué se diferencia de la TEA. Gratis.',
  'prima-de-servicios-y-cesantias': 'Calcula tu prima de servicios, cesantías e intereses con tu base mensual, incluido el auxilio de transporte de 2027, y los días trabajados. Gratis.',
  'uit-y-remuneracion-minima-2026': 'La RMV es de S/ 1.230 desde octubre de 2026 y la UIT 2027, de S/ 5.700. Convierte RMV o UIT a soles al instante, con la norma oficial enlazada.',
  'convertir-uvr-a-pesos': 'Convierte UVR a pesos y pesos a UVR con el valor de la fecha que indiques (Banco de la República). Útil para créditos de vivienda en UVR. Gratis.',
  'convertir-tea-a-tem': 'Convierte una TEA en TEM con la fórmula TEM = (1 + TEA)^(1/12) − 1, para comparar créditos o depósitos en Perú. Gratis, al instante y con ejemplo.',
  'cat-credito-cuotas-fijas': 'Estima el CAT de tu crédito con el monto que recibes, el pago mensual y el número de pagos. Referencia: Banco de México. Gratis y sin registrarte.',
  // A24 · consultas reales de Search Console (14–28 dic): «cdt que es»; «calcular préstamo personal», «cálculo crédito personal».
  'cdt-o-cuenta-de-ahorros': 'Un CDT fija un plazo y una tasa; una cuenta de ahorros te deja retirar. Compara lo que ganarías con cada uno para el mismo saldo y plazo. Gratis.',
  'prestamo-personal': 'Calcula la cuota mensual y el total que devolverás por un préstamo personal con cuota fija, con el importe, el TIN y el plazo. Gratis y sin registrarte.',
  'coche-segun-sueldo': 'Calcula el precio máximo del coche que puedes permitirte con tu sueldo neto, tus gastos, la entrada y la cuota del préstamo. Gratis y sin registrarte.',
};
for (const [k, d] of Object.entries(DESCRIPCION)) if (d.length < 110 || d.length > 160) throw Error('Descripción fuera de 110–160 caracteres: ' + k + ' (' + d.length + ')');
const dineroPorPais = ['EUR','MXN','COP','CLP','ARS','PEN','USD'];
// AUR-026 · DOS PILOTOS de captación orgánica (solo estas dos páginas; el resto del catálogo no cambia). Títulos, H1 y
// descripción a partir de las consultas reales de Search Console (14–19 dic 2026, filtradas por URL). La calculadora sigue
// accesible sin cuenta y con el resultado visible; tras el resultado, un enlace secundario a la app (mismo destino /ir/).
// 31-12 · Vigencia 2027 en páginas cuyo nombre y resumen siguen con 2026 en sus tarjetas porque el piloto A13 del 4x1000
// las enlaza (congelado hasta el 25-01): la página dice 2027 y la tarjeta se alinea al descongelar los pilotos.
const VIGENCIA_2027 = {
  'retencion-rendimientos-uvt-2026': {titulo: 'Retención sobre rendimientos financieros y UVT en Colombia en 2027', resumen: 'Mide la retención sobre el rendimiento gravado y expresa ese rendimiento en UVT de 2027 y de 2026.'},
  'retencion-dividendos-persona-natural': {resumen: 'Estima la retención sobre dividendos nacionales según la tabla del artículo 242 con las UVT de 2027 y de 2026.'},
  'tasa-usura-consumo-diciembre-2026': {titulo: 'Tasa de usura para crédito de consumo en Colombia: diciembre de 2026 y enero de 2027', resumen: 'Compara la tasa EA de consumo y ordinario con el máximo publicado para enero de 2027 y el de diciembre de 2026.'},
};
const PILOTOS = {
  // AUR-031 · Intervención 6 · bloque 02: primer recorrido (pregunta → resultado → cartera real en Aurix).
  'peso-inversion-cartera': {
    tituloSeo: 'Peso de una inversión en tu cartera: calculadora | Aurix',
    titulo: '¿Qué porcentaje de tu cartera representa una inversión?',
    resumen: 'Calcula qué parte de tu cartera depende de una sola inversión y cuánto cambiaría el total si solo esa inversión subiera o bajara.',
    supuestos: 'Supuestos del cálculo: la cartera completa ya incluye esta inversión y los dos importes están en la misma moneda. La variación es un supuesto: solo cambia esta inversión y el resto se mantiene igual. El peso describe el reparto de hoy; el cambio en dinero es lo que movería el supuesto, no una previsión.',
    oferta: 'Sigue cómo cambia el reparto de tu cartera',
    edicion: '28 de diciembre de 2026',
  },
  // AUR-032 · Intervención 6 · sexta herramienta (después de Peso).
  'coste-total-dos-prestamos': {
    tituloSeo: 'Comparar el coste total de dos préstamos | Aurix',
    titulo: '¿Qué préstamo cuesta menos en total?',
    supuestos: 'Supuestos: las dos ofertas te dan el mismo importe y tienen cuotas constantes. Cada gasto pagado aparte se suma una sola vez (si un seguro ya va dentro de la cuota, no lo repitas). El resultado es un coste en dinero, no una tasa anual.',
    cta: 'Conocer Préstamos en Workspace',
    edicion: '22 de diciembre de 2026',
  },
  // AUR-034 · cierre mensual y exposición indirecta.
  'cierre-mensual-cartera': {
    titulo: '¿Cuánto aportaste y cuánto cambió tu cartera?',
    tituloSeo: 'Cierre mensual de cartera: aportaciones y cambio de valor | Aurix',
    supuestos: 'Supuestos: mismas cuentas y mismas fechas al empezar y al acabar el mes. Solo cuentan como aportaciones o retiradas el dinero que entra o sale de tu patrimonio; los traspasos entre tus cuentas no se anotan. No es una tasa de rentabilidad.',
    cta: 'Seguir mi cartera desde hoy',
    edicion: '22 de diciembre de 2026',
  },
  'exposicion-indirecta': {
    titulo: '¿Cuánto tienes en una empresa a través de tus fondos?',
    tituloSeo: 'Exposición a una empresa a través de tus fondos | Aurix',
    supuestos: 'Supuestos: tú escribes el peso de la empresa en cada fondo, copiado de su ficha o de su cartera publicada, y todos los pesos son de la misma fecha. La herramienta no detecta la composición de los fondos. Excluye derivados, apalancamiento y fondos dentro de fondos.',
    cta: 'Consultar el peso de mis fondos en Aurix',
    edicion: '22 de diciembre de 2026',
  },
  // A08-05 · misma URL, dos modos. H1 con la pregunta; la respuesta está en el HTML visible.
  'rebalanceo-dos-activos': {
    titulo: '¿Puedes recuperar tu reparto sin vender?',
    tituloSeo: 'Rebalancear una cartera con aportaciones o sin ellas | Aurix',
    resumen: 'Sí, si aportas lo suficiente a la posición que se ha quedado corta. Elige el peso que quieres y mira cuánto mover si redistribuyes lo que tienes, o cómo repartir una aportación para acercarte sin vender.',
    supuestos: 'Supuestos: dos posiciones en la misma moneda y el peso objetivo lo eliges tú. Sin cotizaciones, compras mínimas, gastos ni impuestos. Es una comparación, no una recomendación.',
    oferta: 'Sigue cómo cambia el reparto de tu cartera',
    edicion: '28 de diciembre de 2026',
  },
  // Org. 10 · bloques 2-4: H1 con la pregunta; pestaña de 60 caracteres como máximo.
  'rebalanceo-varias-posiciones': {titulo: '¿Cuánto mover para volver a tu reparto?', tituloSeo: 'Rebalancear una cartera de varias posiciones | Aurix', edicion: '28 de diciembre de 2026'},
  'concentracion-cartera': {titulo: '¿De cuántas posiciones depende tu cartera?', tituloSeo: 'Concentración de cartera: cinco mayores y divisa | Aurix', edicion: '28 de diciembre de 2026'},
  // 01-01 · Dirección: H1 con la pregunta; pestaña de 60 caracteres como máximo («y retiradas» va en la descripción).
  // A100-02 · bloque 04 · 1.
  'twr-frente-a-tir': {titulo: '¿Por qué tu rentabilidad no coincide con la del fondo?', tituloSeo: 'TWR frente a TIR: la rentabilidad del fondo y la tuya | Aurix'},
  'rentabilidad-cartera-aportaciones': {titulo: '¿Qué rentabilidad has obtenido con tus aportaciones?', tituloSeo: 'Calculadora de rentabilidad con aportaciones | Aurix'},
  'que-movio-tu-cartera': {titulo: '¿Qué posiciones movieron tu cartera?', tituloSeo: 'Qué posiciones movieron tu cartera entre dos fechas | Aurix', edicion: '28 de diciembre de 2026'},
  'comision-compras-periodicas': {titulo: '¿Cuánto te cuesta una comisión fija en compras pequeñas?', tituloSeo: 'Comisión fija: comprar cada mes o cada trimestre | Aurix', edicion: '28 de diciembre de 2026'},
  'efecto-divisa-inversion': {titulo: '¿Cuánto de tu resultado viene del tipo de cambio?', tituloSeo: 'Efecto divisa en una inversión: calculadora | Aurix', edicion: '28 de diciembre de 2026'},
  'recuperar-una-caida': {titulo: '¿Cuánto tiene que subir para recuperar una caída?', tituloSeo: 'Cuánto subir para recuperar una caída | Aurix', edicion: '28 de diciembre de 2026'},
  'meses-de-autonomia': {titulo: '¿Cuántos meses aguanta tu ahorro?', tituloSeo: 'Meses de autonomía con ingresos parciales | Aurix', edicion: '28 de diciembre de 2026'},
  'gastos-compartidos-proporcionales': {titulo: '¿Cuánto pone cada uno en los gastos comunes?', tituloSeo: 'Repartir gastos comunes según ingresos | Aurix', edicion: '28 de diciembre de 2026'},
  'gastos-irregulares-anuales': {titulo: '¿Cuánto apartar cada mes para los gastos del año?', tituloSeo: 'Gastos irregulares: cuánto apartar al mes | Aurix', edicion: '28 de diciembre de 2026'},
  'suscripciones-y-renovaciones': {titulo: '¿Cuánto pagas al año en suscripciones?', tituloSeo: 'Inventario de suscripciones y renovaciones | Aurix', edicion: '28 de diciembre de 2026'},
  'diario-decisiones-inversion': {tituloSeo: 'Diario de decisiones de inversión en Excel | Aurix', edicion: '28 de diciembre de 2026'},
  // Org. 10 · consulta objetivo «calcular solapamiento entre dos fondos por peso».
  'solapamiento-fondos': {
    titulo: '¿Cuánto se parecen tus dos fondos?',
    resumen: 'Pega las composiciones completas de dos fondos o ETF y mira qué parte de cada 100 € está en las mismas posiciones, con el peso que cada una tiene en los dos.',
    tituloSeo: 'Solapamiento entre fondos y ETF por peso | Aurix',
    edicion: '28 de diciembre de 2026',
  },
  'calendario-vencimientos': {
    titulo: '¿Cuándo recuperas tu dinero?',
    tituloSeo: 'Calendario de vencimientos de depósitos a plazo | Aurix',
    edicion: '22 de diciembre de 2026',
  },
  // A100-01 §7 · plantilla de Workspace; el título lleva la consulta «excel varios brókeres».
  'control-multibroker': {tituloSeo: 'Plantilla Excel para varios brókeres y cuentas | Aurix', edicion: '1 de enero de 2027'},
  'sumar-mismo-etf-dos-brokeres': {
    tituloSeo: 'Cómo sumar el mismo ETF en dos brókeres | Aurix',
    edicion: '22 de diciembre de 2026',
  },
  'interes-deposito-a-plazo': {
    // A13 · prueba de CTR PREPARADA y NO publicada: en Search Console (16-27 dic) domina la búsqueda de tasas vigentes,
    // no la de simulación, que era la condición del encargo. Para probarla: 'Depósito a plazo fijo en Perú | Calcula intereses y monto final'.
    tituloSeo: 'Calculadora de depósito a plazo fijo en Perú | Aurix',
    titulo: 'Calculadora de depósito a plazo fijo en Perú',
    resumen: '¿Cuánto recibirías al vencimiento? Calcula el capital, los intereses y el total de un depósito a plazo fijo en soles con la TEA o TREA y los días del plazo. También sirve para estimar los intereses de tu cuenta CTS.',
    // A08-03 · primero la utilidad gratuita siguiente (el calendario admite soles); la cuenta, aparte.
    cta: 'Organizar mis vencimientos', ctaHref: hub + 'plantillas/calendario-vencimientos/',
  },
  // A08-03 · un botón de financiación no aterriza en inversiones: primero el comparador público (admite COP).
  'cuota-credito-vehiculo-colombia': {
    cta: 'Comparar otra oferta', ctaHref: hub + 'comparar/coste-total-dos-prestamos/',
  },
  'calcular-cuatro-por-mil': {
    tituloSeo: 'Calculadora del 4x1000 en Colombia | Aurix',
    titulo: 'Calculadora del 4x1000 en Colombia',
    resumen: '¿Cuánto representa el 4x1000 sobre tu operación? Calcula el gravamen (GMF) sobre la parte no exenta de un movimiento en pesos y el débito total si tu entidad lo cobra aparte.',
    // AUR-029 · Revisión normativa (21-12-2026): ET arts. 871, 872, 879 num. 1 y 881-1; Concepto DIAN 6727 de 2026 (24-04): el
    // sistema del 881-1 no está implementado y «en la práctica» sigue la marcación de una cuenta; Consejo de Estado, Sección
    // Cuarta, Auto 29421 de 06-04-2026: suspensión provisional del criterio DIAN que prescindía de la marcación (sin decisión
    // de fondo conocida a esta fecha). Hay incertidumbre ⇒ simulador NEUTRAL: no decide quién está exento; calcula sobre la
    // parte no exenta que indique el usuario. Retirada la página de la DIAN que anunciaba la eliminación del GMF en 2022.
    supuestos: 'Supuestos del cálculo: tarifa del 4 por mil (0,4 %) sobre la parte del movimiento que tú indiques como no exenta. Este simulador no decide si te corresponde la exención. El Estatuto Tributario (art. 879, num. 1) prevé una exención de hasta 350 UVT al mes en cuentas de ahorro, pero cómo se aplica (una cuenta marcada o el cómputo entre tus cuentas del art. 881-1) está en discusión: en abril de 2026 el Consejo de Estado suspendió provisionalmente el criterio de la DIAN que prescindía de la marcación. Pregunta a tu entidad qué parte te aplica; si no lo sabes, deja 0 y verás el importe máximo. Revisado el 21-12-2026.',
    // A13 · el gasto del 4x1000 continúa en la plantilla de gastos (admite cualquier moneda), no en inversiones.
    cta: 'Incluye este gasto en tu presupuesto mensual', ctaHref: hub + 'plantillas/control-gastos-mensuales/',
  },
};
// Org. 10 · el siguiente beneficio aparece tras el SEGUNDO cálculo propio (no con el ejemplo): una sola invitación a la
// app, sin prometer que las cifras viajan. Hasta entonces no hay enlace a la app dentro del resultado (la tarjeta de abajo sí).
function oferta(texto, ctaUrl) {
  return '<div class="oferta" data-oferta hidden><p class="oferta-t">'+esc(texto)+'</p><a data-cta="oferta" class="cta-btn" href="'+esc(ctaUrl)+'">Crear cuenta gratis <span aria-hidden="true">→</span></a><p class="small">Las cifras de esta página no se copian a tu cuenta: allí añades tus posiciones reales.</p></div>';
}
function calculadora(p, ctaUrl) {
  const piezas = p.campos.map(([nombre,valor,min,max,step,opciones],i) => {
    const {texto: crudo, unidad} = partirEtiqueta(nombre);
    const texto = etiquetaDe(p.slug, crudo);
    const ayuda = ayudaDe(p.slug, nombre);
    const control = step === 'fecha'
      ? '<input data-campo id="v'+i+'" type="date" value="'+esc(valor)+'" min="'+min+'" max="'+max+'" required>'
      : opciones
      ? '<select data-campo id="v'+i+'">'+opciones.map((op,j)=>'<option value="'+(min+j)+'"'+(valor===min+j?' selected':'')+'>'+esc(op)+'</option>').join('')+'</select>'
      : '<div class="inp'+(unidad.length>4?' largo':'')+'"><input data-campo id="v'+i+'" type="number" value="'+valor+'" min="'+min+'" max="'+max+'" step="'+step+'" required>'+(unidad?'<span class="u"'+(unidad==='€'?' data-eur':'')+'>'+esc(unidad)+'</span>':'')+'</div>';
    const etiqueta = '<div class="lab"><label for="v'+i+'">'+esc(texto)+'</label>'+(ayuda?'<details class="help"><summary aria-label="Qué significa: '+esc(texto)+'"><span aria-hidden="true">?</span></summary><p>'+esc(ayuda)+'</p></details>':'')+'</div>';
    return {html:'<div class="control">'+etiqueta+control+'</div>', opcional:esOpcional(nombre,valor)};
  });
  const hayPrincipales = piezas.some(x=>!x.opcional);
  const principales = piezas.filter(x=>!hayPrincipales||!x.opcional).map(x=>x.html).join('\n');
  const opcionales = hayPrincipales ? piezas.filter(x=>x.opcional).map(x=>x.html).join('\n') : '';
  const campos = principales;
  const masCampos = opcionales ? '<details class="mas"><summary>Ajustes opcionales</summary><div class="fields">'+opcionales+'</div></details>' : '';
  const valores = p.campos.map(valorDe);
  const filas = p.calcular(...valores);
  if (!filas.length) throw Error('Resultado vacío: ' + p.slug);
  const moneda = p.moneda || 'EUR';
  const cambioMoneda = !p.pais && !p.moneda && filas.some(f=>['dinero','precio-unitario','dinero-minimo'].includes(f[2])) ? '<div class="control"><label for="moneda">Moneda de los importes</label><select id="moneda">'+dineroPorPais.map(c=>'<option>'+c+'</option>').join('')+'</select></div>' : '';
  const d = comparadores[p.slug];
  const v = d && veredicto(filas, d, moneda, idiomaDe(p));
  const principal = d
    ? {pre:v.pre || 'Con estos datos', titulo:v.titulo, detalle:v.detalle}
    : {pre:filas[0][0], titulo:mostrar(filas[0][1],filas[0][2],moneda,idiomaDe(p)), detalle:''};
  const resto = d ? filas.filter((_,i)=>!d.filas.includes(i)) : filas.slice(1);
  const dl = resto.map(([etiqueta,valor,unidad])=>'<div><dt>'+esc(etiqueta)+'</dt><dd>'+esc(mostrar(valor,unidad,moneda,idiomaDe(p)))+'</dd></div>').join('\n');
  const opciones = d ? '<div class="opts" data-opciones>'+d.filas.map((indice,pos)=>{
      const [etiqueta,valor,unidad] = filas[indice];
      return '<div class="opt'+(pos===v.ganador?' gana':'')+'"><span class="opt-n">'+esc(etiqueta)+'</span><strong class="opt-v">'+esc(mostrar(valor,unidad,moneda,idiomaDe(p)))+'</strong>'+(pos===v.ganador?'<em class="badge">'+esc(v.etiqueta)+'</em>':'')+'</div>';
    }).join('')+'</div>' : '';
  // A12 · con nueve o más casillas visibles la columna de datos triplica la del resultado: se apilan (datos a lo ancho, resultado debajo).
  const ancha = piezas.filter(x=>!hayPrincipales||!x.opcional).length + (cambioMoneda?1:0) >= 9;
  return `<section class="panel calc${d?' cmp':''}${ancha?' ancha':''}" id="calculadora" data-moneda="${esc(moneda)}" aria-labelledby="calc-titulo">
<div class="calc-head"><h2 id="calc-titulo">Haz tus cuentas</h2><p class="small">Cambia los datos del ejemplo para ver tu resultado.</p></div>
<div class="datos"><p class="paso"><span>1</span>Tus datos</p>
<fieldset disabled aria-labelledby="calc-titulo"><div class="fields">${campos}${cambioMoneda}</div>${masCampos}</fieldset></div>
<div class="salida" aria-live="polite" aria-atomic="true"><p class="paso"><span>2</span>${d?'Comparación con tus datos':'Tu resultado'}</p>${PILOTOS[p.slug]?.supuestos?'<p class="small supuestos">'+esc(PILOTOS[p.slug].supuestos)+'</p>':''}
<div class="veredicto${d?'':' neutro'}" data-veredicto><span class="v-pre">${esc(principal.pre)}</span><strong class="v-titulo">${esc(principal.titulo)}</strong><span class="v-detalle">${esc(principal.detalle)}</span></div>
<div class="res">${opciones}<dl>${dl}</dl><p role="status"></p>${d?'<p class="small nota">Resultado orientativo, según los supuestos de «Cómo se calcula».</p>':''}${PILOTOS[p.slug]?.oferta ? oferta(PILOTOS[p.slug].oferta, ctaUrl) : '<a data-cta="resultado" class="micro" href="'+esc(PILOTOS[p.slug]?.ctaHref || ctaUrl)+'">'+esc(PILOTOS[p.slug]?.cta || 'Ver cómo encaja en mi patrimonio')+' <span aria-hidden="true">→</span></a>'}</div></div>
<noscript>El resultado corresponde a los datos del ejemplo. Activa JavaScript para modificarlos.</noscript></section>`;
}
// Org. 10 · herramientas con FILAS (assets/tabla.mjs): el HTML inicial sale del mismo cálculo que el navegador.
function controlTabla(c, valor, id) {
  if (c.tipo === 'sel') return '<select data-k="'+c.k+'"'+(id?' id="'+id+'"':'')+'>'+c.opciones.map(o=>'<option'+(o===valor?' selected':'')+'>'+esc(o)+'</option>').join('')+'</select>';
  const tipo = c.tipo === 'fecha' ? 'date' : 'text', modo = c.tipo === 'num' ? ' inputmode="decimal"' : '';
  return '<input type="'+tipo+'" data-k="'+c.k+'"'+(id?' id="'+id+'"':'')+modo+' autocomplete="off" spellcheck="false" value="'+esc(valor ?? '')+'"'+(c.ph?' placeholder="'+esc(c.ph)+'"':'')+'>';
}
function tablaHtml(p) {
  const t = p.tablaFilas, filas = t.ejemplo;
  const extras = Object.fromEntries((t.extras||[]).map(e=>[e.k, e.valor]));
  const r = p.calcularTabla(filas, extras, ayudasTabla);
  const plantilla = (f, n) => '<div class="tb-fila" data-fila-pos>'+t.columnas.map(c=>'<label class="tb-c"><span>'+esc(c.nombre)+'</span>'+controlTabla(c, f[c.k])+'</label>').join('')+
    '<button type="button" class="bk-quitar" data-quitar hidden aria-label="Quitar '+esc(t.fila.toLowerCase())+(n?' '+n:'')+'">Quitar</button></div>';
  const columnas = t.columnas.map(c=>c.ancho||'minmax(0,1fr)').join(' ')+' 5.6rem';
  const campos = (t.extras||[]).map(e=>'<div class="control"><div class="lab"><label for="tb-'+e.k+'">'+esc(e.nombre)+'</label>'+(e.ayuda?'<details class="help"><summary aria-label="Qué significa: '+esc(e.nombre)+'"><span aria-hidden="true">?</span></summary><p>'+esc(e.ayuda)+'</p></details>':'')+'</div>'+
    (e.unidad?'<div class="inp">':'')+controlTabla(e, e.valor, 'tb-'+e.k).replace(' data-k="'+e.k+'"','')+(e.unidad?'<span class="u">'+esc(e.unidad)+'</span></div>':'')+'</div>').join('');
  return `<section class="panel calc bk tb" id="tabla" aria-labelledby="calc-titulo" style="--tb-cols:${columnas}">
<div class="calc-head"><h2 id="calc-titulo">Haz tus cuentas</h2><p class="small">${esc(t.intro)}</p></div>
<div class="datos"><p class="paso"><span>1</span>${esc(t.titulo)}</p>
${campos ? '<div class="fields tb-extras">'+campos+'</div>' : ''}
<div class="tb-cab" aria-hidden="true">${t.columnas.map(c=>'<span>'+esc(c.nombre)+'</span>').join('')}<span></span></div>
<div data-filas>${filas.map((f,i)=>plantilla(f,i+1)).join('')}</div>
<template data-fila>${plantilla({})}</template>
<div class="actions bk-acciones"><button type="button" class="bk-mas" data-anadir hidden>Añadir ${esc(t.fila.toLowerCase())}</button>${t.vaciar ? '<button type="button" class="bk-vaciar" data-vaciar hidden>Vaciar</button>' : ''}<button type="button" class="bk-vaciar" data-ejemplo hidden>Restaurar ejemplo</button>${t.imprimir ? '<button type="button" class="bk-imprimir" data-imprimir hidden>Imprimir resumen</button>' : ''}</div>${t.csv ? '\n<p class="small tb-csv"><a download href="'+hub+'descargas/'+t.csv+'">Descargar el ejemplo en CSV</a> (fechas AAAA-MM-DD). Solo contiene el ejemplo, no tus datos.</p>' : ''}
${t.calendario ? '<p class="tb-ics"><button type="button" class="bk-mas" data-ics hidden>Descargar calendario (.ics)</button><span class="small">Cada pago en su mes, cada año, y un aviso mensual para apartar la cuota. Se crea en tu navegador.</span></p>' : ''}
<p class="small" data-sin-js>Activa JavaScript para añadir filas y recalcular.</p></div>
<div class="salida"${p.modulo ? '' : ' aria-live="polite" aria-atomic="true"'}><p class="paso"><span>2</span>Tu resultado</p>
<p class="small supuestos">${esc(t.supuestos)}</p>
<div class="veredicto neutro" data-veredicto${p.modulo ? ' aria-live="polite" aria-atomic="true"' : ''}>${veredictoHtml(r)}</div>
<div class="res"><div data-res>${resultadoHtml(r)}</div><p role="status"></p>
<p class="small">Los datos se procesan en este dispositivo y no se envían a Aurix.</p></div></div>
<noscript>El resultado corresponde a los datos del ejemplo. Activa JavaScript para modificarlos.</noscript></section>${t.comparar ? comparaTabla(p) : ''}`;
}
// 01-01 · dos ejemplos calculados con la misma función, en su propio bloque: compararlos no toca los datos escritos.
function comparaTabla(p) {
  const c = p.tablaFilas.comparar, rs = c.casos.map(k => p.calcularTabla(k.filas, k.extras, ayudasTabla));
  const filas = [['Cambio en euros', ...rs.map(r => r.datos[0][1])], ['Rentabilidad personal anual', ...rs.map(r => r.titulo)]];
  return '<details class="panel tb-comparar"><summary>'+esc(c.titulo)+'</summary>'+tabla({cabeceras: ['', ...c.casos.map(k => k.nombre)], filas})+'<p>'+esc(c.texto)+'</p></details>';
}
// AUR-034 · campo de fecha: la fórmula recibe días desde 1970-01-01 (UTC), igual en el HTML inicial y en el navegador.
function valorDe(c) { return c[4] === 'fecha' ? Date.parse(c[1] + 'T00:00:00Z') / 864e5 : c[1]; }
// A22 · otras formas de pedir lo mismo (siglas, inglés de bróker, preguntas): solo alimentan el buscador del catálogo.
const SINONIMOS = {
  'twr-frente-a-tir': 'twr tir mwr xirr rentabilidad ponderada por tiempo time weighted money weighted fondo no coincide mi rentabilidad gestor diferencia aportaciones',
  'rentabilidad-cartera-aportaciones': 'tir xirr tir.no.per tir no per rentabilidad personal ponderada por dinero mwr money weighted aportaciones retiradas flujos fechas cuanto he ganado mi cartera',
  'control-multibroker': 'multibroker multibróker varios brokers brókeres bancos cuentas consolidar excel plantilla importar csv',
  'sumar-mismo-etf-dos-brokeres': 'mismo etf dos brokers brokeres duplicado cuentas sumar posiciones unidades',
  'interes-compuesto': 'capitalizacion simular crecimiento inversion aportaciones tasa nominal efectiva',
  'concentracion-cartera': 'diversificacion riesgo cartera mayores posiciones',
  'cierre-mensual-cartera': 'excel cierre mes cartera hoja saldo',
  'que-movio-tu-cartera': 'cuanto gane descontando aportaciones cambio cartera rendimiento',
  'exposicion-indirecta': 'empresa repetida varios fondos peso',
  'cuota-hipoteca': 'prestamo vivienda mensualidad',
  'calcular-cuatro-por-mil': '4x1000 gmf gravamen movimientos financieros',
  'comision-compras-periodicas': 'comision compras pequenas invertir cada mes trimestre',
  'ahorro-mensual-para-una-meta': 'cuanto ahorrar objetivo mensual meta',
  'efecto-divisa-inversion': 'dolar moneda tipo de cambio eur usd',
  'tcea-prestamo-cuotas-fijas': 'tcea costo efectivo anual credito',
  'cat-credito-cuotas-fijas': 'cat costo anual total credito',
  'cae-credito-consumo': 'cae carga anual equivalente credito',
};
// Solo los índices llevan país y sinónimos: las tarjetas de «Recursos relacionados» de cada página no cambian (A13).
function tarjetas(lista, busqueda = false) {
  return '<ul class="cards">'+lista.map(p=>'<li '+(busqueda?'data-pais="'+(p.pais||'')+'" data-terminos="'+esc([p.grupo,p.resumen,SINONIMOS[p.slug]].filter(Boolean).join(' '))+'"':'data-terminos="'+esc(p.grupo+' '+p.resumen)+'"')+'><a href="'+rutaDe(p)+'"><small>'+esc(etiquetaPais(p)+' · '+p.grupo)+'</small>'+esc(p.titulo)+'</a></li>').join('\n')+'</ul>';
}

const hermanas = [
 ['G3','I7','P2','E1'], ['D16','T-4','E15'], ['G31','E15','E14','T-4'],
 ['A1','G14','A11','A12','I4'], ['A2','A3','E9','E11','E13'], ['I1','D1','I4','I6'],
 ['H1','H2','H4','H5','T-8','N1'],['P1','P2','P10','P11','T-6'], ['I2','I3','I5','T-5'], ['T1','T2','T3','A11'],
 ['E12','E16','T-1','T-2','T-3','T-7'], ['N2','D13','T-2'],
 ['P9','P7','H9'], ['A6','D10','F7'], ['E3','P8','A7'], ['E5','H11','P14'], ['H13','H16','E2'], ['P13','H14','A10'],
 // AUR-031 · peso, precio medio y rebalanceo se enlazan entre sí (dos enlaces entrantes como mínimo para Peso).
 ['I21','I8','I9','I22'],
 // Org. 10 · familias nuevas.
 ['I9','I25','I26','I27'], ['E12','E20','T13','T14'], ['T-1','T13','T14','E21'], ['I1','F20','F5'], ['I28','I27','X1'], ['T11','T15','I27'],
 // A23 · relaciones con sentido para páginas con demanda y ningún enlace contextual entrante: el sueldo líquido se
 // calcula con la UTM; el coche según sueldo depende del sueldo neto y del préstamo; el crédito de vehículo tiene como
 // tope la usura; la prima suele ir a un CDT o a una cuenta de ahorros.
 ['T4','F14'], ['P4','P1','T1'], ['P8','F11'], ['T8','D11'],
 // A23 · herramientas nuevas: liquidación ↔ prima y cesantías; honorarios ↔ sueldo líquido.
 ['T16','T8'], ['T17','T4'],
 // A24 · finiquito ↔ aguinaldo proporcional (México).
 ['T18','T6'],
 // A24 · plantilla de seguimiento ↔ registro de dividendos y patrimonio neto personal.
 ['T-9','T-5','T-4']
];
// AUR-032 · enlace contextual desde las páginas de comisiones de brókeres hacia «reunir dos brókeres».
const CONTEXTO = {
  'prima-de-servicios-y-cesantias': ['T16', '¿Terminó tu contrato? Calcula la liquidación completa', 'Prima, cesantías, intereses y vacaciones no disfrutadas, con el auxilio de transporte de 2027.'],
  // A23 · el simulador de interés compuesto compara tasa efectiva y nominal: siguiente paso natural desde las páginas de tasas.
  'diferencia-tin-tae': ['A1', 'Comprueba la diferencia en euros con el simulador de interés compuesto', 'Con 12.000 € durante un año, un 12 % efectivo da 13.440 € y un 12 % nominal capitalizado cada mes, 13.521,90 €.'],
  'tin-tae-cuenta-remunerada': ['A1', 'Proyecta tu ahorro con la TIN o la TAE de tu cuenta', 'El simulador acepta tasa nominal (capitalización mensual) o efectiva, y muestra el saldo de cada mes.'],
  'convertir-tin-tae': ['A1', 'Proyecta tu ahorro con esa TIN o TAE en el simulador de interés compuesto'],
  'tasa-mensual-a-efectiva-anual': ['A1', 'Proyecta tu ahorro o tu inversión con esa tasa efectiva anual'],
  'convertir-tna-a-tea': ['A1', 'Proyecta tu ahorro con la TNA (capitalización mensual) o con la TEA'],
  'convertir-tea-a-tem': ['A1', 'Proyecta tu ahorro mes a mes con esa TEA en el simulador de interés compuesto'],
  'comparar-comisiones-brokers': ['I22', 'Reunir las posiciones de dos brókeres'],
  'comisiones-brokers-apps-inversion-latinoamerica': ['I22', 'Reunir las posiciones de dos brókeres'],
  // AUR-034 · exposición indirecta y cierre mensual.
  'msci-world-sp500': ['I23', 'Calcular tu exposición a una empresa a través de tus fondos'],
  // A08-05 · Peso → reparto con la próxima aportación (sustituye a exposición indirecta: una sola continuación).
  'peso-inversion-cartera': ['I9', 'Prueba un reparto con tu próxima aportación'],
  'rendimiento-cdt': ['T12', '¿Cuándo recuperas el dinero de cada depósito?'],
  'registro-dividendos': ['T11', 'Separa tus aportaciones del cambio de valor', 'Un traspaso entre tus cuentas incluidas no es una entrada de dinero.'],
  'patrimonio-neto': ['T11', 'Separa tus aportaciones del cambio de valor', 'Un traspaso entre tus cuentas incluidas no es una entrada de dinero.'],
  // AUR-033 · préstamo personal (ES) y cuota fija (PE, MX, CL) → comparar el coste total de dos ofertas.
  'prestamo-personal': ['D20', 'Comparar el coste total de dos préstamos'],
  'tae-prestamo': ['D20', 'Comparar el coste total de dos préstamos'],
  'cat-credito-cuotas-fijas': ['D20', 'Compara el coste en dinero de dos ofertas'],
  'tcea-prestamo-cuotas-fijas': ['D20', 'Compara el coste en dinero de dos ofertas'],
  'cae-credito-consumo': ['D20', 'Compara el coste en dinero de dos ofertas'],
  // A08-04 · una continuación destacada por resultado (vehículo CO y depósito PE ya la tienen en el enlace del resultado).
  'credito-automotriz-mexico': ['D20', '¿Tienes otra oferta? Compara lo que pagarías en total'],
  'precio-medio-compra': ['I21', '¿Cuánto representa en tu cartera?'],
  'rebalanceo-dos-activos': ['I21', '¿Cuánto representa cada posición en tu cartera?'],
  'exposicion-indirecta': ['I21', '¿Cuánto representa en tu cartera?'],
  // Org. 10 · del solapamiento entre dos fondos a lo que pesa UNA empresa en tu cartera.
  'solapamiento-fondos': ['I23', '¿Cuánto representa una empresa en tu cartera?'],
  // Org. 10 · bloques 2-4: una continuación por resultado.
  'rebalanceo-varias-posiciones': ['I26', '¿Cuánto dependes de tus cinco mayores posiciones?'],
  'concentracion-cartera': ['I24', '¿Cuánto se parecen tus fondos entre sí?'],
  'que-movio-tu-cartera': ['T11', 'Haz el cierre de cada mes'],
  'comision-compras-periodicas': ['I1', 'Calcular el coste anual del fondo', 'Elige una frecuencia y comprueba cuánto pagarías también por mantener el fondo.', 'antes'],
  'efecto-divisa-inversion': ['I27', '¿Qué posiciones movieron tu cartera?'],
  'recuperar-una-caida': ['I27', '¿Qué posiciones movieron tu cartera?'],
  // A16 · 16D — del método de pago de deudas a la plantilla que lo organiza mes a mes (relación que no existía).
  'bola-de-nieve-o-avalancha': ['T-6', 'Organiza el pago de tus deudas mes a mes'],
  // M2 de Marketing (noche 30-12) · «tras el resultado»: una frase que plantea la siguiente pregunta y una sola llamada.
  // Fuera hasta el 25-01: solapamiento (piloto A13). Exposición indirecta sigue con su simulador en la misma página.
  'meses-de-autonomia': ['T13', 'Revisar mis gastos anuales', 'Comprueba si has contado los gastos que se pagan una vez al año.', 'antes'],
  // A100-01 §7 · de la plantilla de una cuenta a la de varias.
  'seguimiento-inversiones-excel': ['T-10', 'Usar la plantilla para varios brókeres', '¿Tienes inversiones en más de un bróker o banco?'],
  'sumar-mismo-etf-dos-brokeres': ['I21', 'Calcular su peso en mi cartera', 'Ya tienes el total. ¿Qué parte de tu cartera representa?', 'antes'],
  'cierre-mensual-cartera': ['I27', 'Ver qué posiciones lo movieron', 'Ya tienes el cambio sin aportaciones. Para entenderlo, revisa qué posiciones subieron o bajaron.', 'antes'],
  'fondo-de-emergencia': ['E20', '¿Y si tus ingresos bajan? Mira cuántos meses aguantas'],
  'gastos-compartidos-proporcionales': ['T-3', 'Reparte tu parte con el 50/30/20'],
  'gastos-irregulares-anuales': ['T14', 'Revisa también tus suscripciones'],
  'suscripciones-y-renovaciones': ['T13', 'Prepara los gastos irregulares del año'],
  // 01-01 · Dirección: la CAGR no admite movimientos; quien aportó o retiró dinero sigue en la calculadora con fechas.
  'rentabilidad-anualizada': ['I29', 'Calcular mi rentabilidad con aportaciones', '¿Has aportado o retirado dinero en distintas fechas?', 'antes'],
  // A100-02 · bloque 04 · 2: la TWR lleva a la TIR personal con los mismos datos.
  'twr-frente-a-tir': ['I29', 'Calcular solo mi rentabilidad personal', 'Sin valores intermedios: solo fechas, movimientos y los valores al empezar y al acabar.', 'antes'],
  'rentabilidad-cartera-aportaciones': ['T11', 'Haz el cierre de cada mes', 'Para seguirla mes a mes, anota cada cierre con lo que aportaste y cuánto cambió tu cartera.', 'antes'],
  'importe-neto-transferencia-internacional': ['X1', '¿Cuánto de tu resultado viene del tipo de cambio?'],
};
// A08-04 · continuación destacada: UNA por resultado, justo debajo del cálculo, a otra herramienta gratuita. Enlace
// HTML normal a la URL canónica (sin UTM internos ni cifras); la persona decide si sigue.
function continuacion(destino, [, texto, nota, antes]) {
  const enlace = '<p><a class="action" href="'+rutaDe(destino)+'">'+esc(texto)+' →</a></p>';
  if (antes) return '<section class="panel continua" aria-label="Siguiente cálculo"><p class="eyebrow">Siguiente cálculo</p><p>'+esc(nota)+'</p>'+enlace+'</section>';   // M2 · la pregunta, y después la llamada
  return '<section class="panel continua" aria-label="Siguiente cálculo"><p class="eyebrow">Siguiente cálculo</p>'+enlace+(nota?'<p class="small">'+esc(nota)+'</p>':'')+'</section>';
}
const PILOTOS_A13 = new Set(['calcular-cuatro-por-mil', 'interes-deposito-a-plazo', 'solapamiento-fondos']);
function relacionadas(p) {
  const explicitas = (p.relacionados||[]).map(id=>porId.get(id)).filter(Boolean);
  const lecturas = catalogo.filter(q=>q.calculadoraId && p.ids.includes(q.calculadoraId));
  const afines = hermanas.filter(g=>p.ids.some(id=>g.includes(id))).flatMap(g=>g.map(id=>porId.get(id))).filter(Boolean);
  const vecinas = catalogo.filter(q=>q.grupo===p.grupo && (!q.pais || q.pais===p.pais));
  // A23 · cuatro relacionados (antes tres): con tres, los huecos se llenaban siempre con las mismas páginas y otras no
  // recibían ningún enlace. Las páginas de los pilotos A13 conservan sus tres hasta su revisión.
  const lista = [...new Set([...lecturas,...explicitas,...afines,...vecinas])].filter(q=>q!==p && (!q.pais || !p.pais || p.pais===q.pais));
  if (PILOTOS_A13.has(p.slug)) return lista.slice(0,3);
  // El cuarto hueco no apunta a un piloto: un enlace nuevo hacia él alteraría su medición.
  const cuarto = lista.slice(3).find(q => !PILOTOS_A13.has(q.slug));
  return cuarto ? [...lista.slice(0,3), cuarto] : lista.slice(0,3);
}

const editorial = (bloques=[]) => bloques.map(([h,t])=>'<h3>'+esc(h)+'</h3><p>'+esc(t)+'</p>').join('\n');
function tabla(t) {
  return '<div class="scroll"><table><thead><tr>'+t.cabeceras.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+t.filas.map(f=>'<tr>'+f.map((c,i)=>'<td data-label="'+esc(t.cabeceras[i]||'')+'">'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
const inicio = [['Aurix','/'],['Herramientas',hub]];
function descargar(p) {
  return '<section class="panel"><h2>Descarga la plantilla</h2><p>'+esc(p.textoDescarga||'El archivo de Excel contiene las fórmulas y se puede importar a Google Sheets. El CSV sirve para registrar datos.')+'</p><div class="actions">'+[[p.descarga,'Descargar Excel'],[p.csv,'Descargar CSV'],...(p.mas||[])].map(([f,t],i)=>{
    if (!/^[a-z0-9-]+\.(xlsx|csv)$/.test(f) || !existsSync(join(landing,hub,'descargas',f))) throw Error('Falta descarga: '+f);
    return '<a '+(i===0?'class="action" ':'')+'download href="'+hub+'descargas/'+f+'">'+t+'</a>';
  }).join('')+'</div></section>';
}
for (const p of catalogo) {
  const ruta = rutaDe(p);
  const tipo = tipoDe(p);
  const base = indiceDe(p);
  const migas = [...inicio,...(p.pais?[[etiquetaPais(p),base]]:[]),[tipos[tipo],base+'#'+tipo],[(PILOTOS[p.slug]||VIGENCIA_2027[p.slug]||{}).titulo||p.titulo,ruta]];
  const fuenteLista = [p.fuente,...(p.fuentesAdicionales||[]), ...(p.fuentesExtra||[])];
  if (fuenteLista.some(f=>!Array.isArray(f)||!/^https:\/\//.test(f[1]))) throw Error('Fuente incompleta: '+p.slug);
  const fuentes = fuenteLista.map(([texto,url])=>enlace(url,texto)).join(' · ');
  const afin = relacionadas(p);
  const ctaUrl = irA(p.slug);
  const [titularCta, lineaCta, botonCta] = CTA[familiaDe(p.slug)];
  const cta = '<section class="cta-aurix" aria-labelledby="cta-t"><div class="cta-txt"><p class="eyebrow">Aurix</p><h2 id="cta-t">'+titularCta+'</h2>'+
    '<p>'+esc(lineaCta)+'</p>'+
    '<a data-cta="tarjeta" class="cta-btn" href="'+esc(ctaUrl)+'">'+esc(botonCta)+' <span aria-hidden="true">→</span></a></div>'+
    // Org. 10 · imagen real (no fondo CSS): si no carga, la tarjeta pasa a una columna en vez de dejar un marco vacío.
    '<figure class="cta-img"><img src="/assets/hero-dashboard-v3-full-es.jpg" srcset="/assets/hero-dashboard-v3-full-es.jpg 1x, /assets/hero-dashboard-v3-full-es-2x.jpg 2x" width="1248" height="406" alt="Panel de Aurix con un patrimonio de ejemplo" loading="lazy" decoding="async"><figcaption>Datos de ejemplo</figcaption></figure></section>';
  const siguiente = p.calculadoraId && porId.get(p.calculadoraId);
  if (p.calculadoraId && !(siguiente?.calcular || siguiente?.interactiva)) throw Error('Calculadora sin resolver: '+p.slug);
  const titularMetodo = (p.calcular||p.tablaFilas)?'Cómo se calcula':p.interactiva?'Cómo funciona':p.descarga?'Cómo funciona la plantilla':'Cómo interpretarlo';
  const util = !!(p.calcular || p.descarga || p.interactiva || p.tablaFilas);
  const ctx = CONTEXTO[p.slug] && porId.get(CONTEXTO[p.slug][0]);
  if (CONTEXTO[p.slug] && !ctx && !retenidosIds.has(CONTEXTO[p.slug][0])) throw Error('Contexto sin destino: ' + p.slug);
  const profundo = editorial(p.articulo)+editorial(p.preguntas);
  const articulo = util
    ? '<section class="how"><h2>'+titularMetodo+'</h2><p>'+esc(p.metodo)+'</p></section>'
    : '<section class="article"><h2>'+titularMetodo+'</h2><p>'+esc(p.metodo)+'</p>'+profundo+'</section>';
  const cuerpo = [
    p.calcular ? calculadora(p, ctaUrl) : p.interactiva ? p.interactiva.html(ctaUrl) : p.tablaFilas ? tablaHtml(p) : p.descarga ? descargar(p) : '',
    p.tras ? p.tras(ctaUrl) : '',
    util && ctx ? continuacion(ctx, CONTEXTO[p.slug]) : '',
    util ? cta : '',
    util ? articulo : '',
    p.extra || '',
    p.enlaces ? '<section class="panel"><h2>Siguiente paso</h2><div class="actions">'+p.enlaces.map(([u,t])=>'<a class="action" href="'+esc(u)+'">'+esc(t)+' →</a>').join('')+'</div></section>' : '',
    p.tabla ? '<section class="compara"><h2>'+esc(p.tabla.titulo||'Qué comparar')+'</h2>'+(p.tabla.nota?'<p class="small">'+esc(p.tabla.nota)+'</p>':'')+tabla(p.tabla)+'</section>' : '',
    util ? '' : articulo,
    !util && ctx ? '<section class="panel"><p><a href="'+rutaDe(ctx)+'">'+esc(CONTEXTO[p.slug][1])+' →</a></p></section>' : '',
    util && profundo ? '<section class="article"><h2>Para entenderlo mejor</h2>'+profundo+'</section>' : '',
    siguiente ? '<section class="panel"><h2>Haz tus cuentas</h2><p>'+esc(siguiente.resumen)+'</p><div class="actions"><a class="action" href="'+rutaDe(siguiente)+'">'+esc(siguiente.titulo)+' →</a></div></section>' : '',
    !util ? cta : '',
    '<section class="source"><h2>Fuentes y alcance</h2><p>'+fuentes+'</p><p class="small">Equipo Aurix · Edición del '+esc((PILOTOS[p.slug]||{}).edicion||p.edicion||'14 de diciembre de 2026')+'. Información educativa. '+enlace(metodologia,'Consulta la metodología')+'.</p></section>',
    afin.length?'<section><h2>Recursos relacionados</h2>'+tarjetas(afin)+'</section>':''
  ].filter(Boolean).join('\n');
  const formula = (p.modulos||[]).map(m=>"import '"+assets+m+"';\n").join('') + (p.tablaFilas ? (p.modulo ? "import {activarFlujos as activarTabla, tasaFechada, leerImporte} from '"+assets+p.modulo+"';\n" : "import {activarTabla} from '"+assets+"tabla.mjs';\n")+"activarTabla("+JSON.stringify({fila:p.tablaFilas.fila,max:p.tablaFilas.max||10,columnas:p.tablaFilas.columnas.map(({k,nombre,tipo})=>({k,nombre,tipo})),extras:(p.tablaFilas.extras||[]).map(({k})=>({k})),calendario:p.tablaFilas.calendario||null})+", "+p.calcularTabla.toString()+");\n" : p.interactiva ? "import '"+assets+p.interactiva.modulo+"';\n" : p.calcular ? "import {cuota, futuro} from '"+assets+"calculo.mjs';\nimport {activar} from '"+assets+"interaccion.mjs';\nactivar("+p.calcular.toString()+(comparadores[p.slug]?", "+JSON.stringify(comparadores[p.slug]):"")+");\n" : '');
  if (p.calcular || p.interactiva || p.tablaFilas) {
    const m = medirDe(p);
    if (medibles.has(m)) throw Error('Página de resultado duplicada: ' + m);
    medibles.set(m, ruta);
  }
  const marca = (p.calcular || p.interactiva || p.tablaFilas) ? "document.documentElement.dataset.medir = '" + medirDe(p) + "';\n" : '';
  const script = '<script type="module">\n'+marca+formula+"document.querySelectorAll('[data-cta]').forEach(a => a.addEventListener('click', () => window.va?.('event', { name: 'cta_aurix', data: { recurso: location.pathname, lugar: a.dataset.cta } })));\n</script>";
  const pil = PILOTOS[p.slug] || VIGENCIA_2027[p.slug] || {};
  pagina({ruta,titulo:pil.titulo||p.titulo,resumen:pil.resumen||p.resumen,idioma:idiomaDe(p),migas,cuerpo,schema:(p.calcular||p.interactiva||p.tablaFilas)?'WebApplication':'Article',script,ir:p.slug,tituloSeo:pil.tituloSeo||TITULO_CORTO[p.slug]||null,descripcion:pil.resumen?null:DESCRIPCION[p.slug]||null,estilos:p.estilos?'<link rel="stylesheet" href="'+assets+p.estilos+'">':''});
}

// Catálogo 31-12 (Marketing) · un color por categoría con medida (franja y etiqueta) y la guía como un solo bloque
// visible. Solo en las páginas de catálogo: las tarjetas de «Recursos relacionados» (tarjetas()) no cambian.
const COLOR_GRUPO = {'Inversión':'azul', 'Patrimonio':'azul', 'Jubilación':'azul', 'Vivienda':'ambar', 'Préstamos y deudas':'ambar', 'Préstamos':'ambar', 'Crédito':'ambar',
  'Ahorro':'verde', 'Plantillas':'verde', 'Fiscalidad':'violeta', 'Ingresos':'violeta', 'Conversores':'gris'};
// Las plantillas toman el color de su TEMA, no de su formato (Marketing, 31-12); si no encajan claramente, verde.
const PLANTILLA_TEMA = {'control-multibroker':'azul', 'cierre-mensual-cartera':'azul', 'diario-decisiones-inversion':'azul', 'seguimiento-inversiones-excel':'azul', 'registro-dividendos':'azul',
  'patrimonio-neto-personal':'azul', 'checklist-compra-vivienda':'ambar', 'plan-pagar-deudas':'ambar'};
const colorDe = p => { const c = (p.grupo === 'Plantillas' && PLANTILLA_TEMA[p.slug]) || COLOR_GRUPO[p.grupo]; if (!c) throw Error('Catálogo: grupo sin color: ' + p.grupo); return c; };
const ORDEN_COLOR = ['azul','ambar','verde','violeta','gris'];
const etiquetaCatalogo = p => (p.pais ? paises[p.pais] + ' · ' : '') + p.grupo;
function tarjetasCatalogo(lista) {
  return '<ul class="cards cat-cards">'+lista.map(p=>'<li data-color="'+colorDe(p)+'" data-pais="'+(p.pais||'')+'" data-terminos="'+esc([p.grupo,p.resumen,SINONIMOS[p.slug]].filter(Boolean).join(' '))+'"><a href="'+rutaDe(p)+'"><small>'+esc(etiquetaCatalogo(p))+'</small>'+esc(p.titulo)+'</a></li>').join('\n')+'</ul>';
}

// AUR-031 · Intervención 6 · catálogo por TAREA (enlaces HTML, sin JavaScript). Solo se pintan las fichas que existen.
const TAREAS = [
  ['Entender mi cartera', 'azul', ['peso-inversion-cartera','concentracion-cartera','que-movio-tu-cartera','sumar-mismo-etf-dos-brokeres','exposicion-indirecta','solapamiento-fondos','rebalanceo-varias-posiciones','precio-medio-compra','rebalanceo-dos-activos','patrimonio-neto','cierre-mensual-cartera']],
  ['Comparar financiación', 'ambar', ['coste-total-dos-prestamos','bola-de-nieve-o-avalancha','ratio-endeudamiento','recuperar-gastos-refinanciacion']],
  ['Organizar mi ahorro', 'verde', ['fondo-de-emergencia','meses-de-autonomia','gastos-irregulares-anuales','suscripciones-y-renovaciones','gastos-compartidos-proporcionales','ahorro-mensual-para-una-meta','calendario-vencimientos','control-gastos-mensuales']],
];
// 5 por grupo en todos los tamaños; el resto, en «Ver N más» dentro del mismo grupo (sin JavaScript).
const GUIA_VISIBLES = 5;
function porTarea() {
  const secciones = TAREAS.map(([nombre, color, slugs]) => {
    const fichas = slugs.map(s => catalogo.find(p => p.slug === s && !p.pais && !(p.descarga && catalogo.some(q => q.slug === s && !q.descarga)))).filter(Boolean);
    const lista = grupo => '<ul>'+grupo.map(p=>'<li><a href="'+rutaDe(p)+'">'+esc(p.titulo)+' <span aria-hidden="true">→</span></a></li>').join('')+'</ul>';
    const resto = fichas.slice(GUIA_VISIBLES);
    return fichas.length ? '<section class="guia-g" data-color="'+color+'"><h3>'+esc(nombre)+'</h3>'+lista(fichas.slice(0, GUIA_VISIBLES))+
      (resto.length ? '<details class="guia-mas"><summary>Ver '+resto.length+' más</summary>'+lista(resto)+'</details>' : '')+'</section>' : '';
  }).filter(Boolean);
  return secciones.length ? '<nav aria-label="Herramientas por tarea" class="tareas guia"><h2>Empieza por tu pregunta</h2><div class="guia-grid">'+secciones.join('')+'</div></nav>' : '';
}

function listado(lista, pais) {
  const ruta = pais ? '/'+pais.toLowerCase()+'/' : hub;
  const titulo = pais ? 'Herramientas financieras de '+paises[pais] : 'Herramientas financieras';
  const resumen = pais ? 'Consulta cálculos, ejemplos y referencias de '+paises[pais]+' para tus decisiones de ahorro, vivienda e inversión.' : 'Calcula una cuota, compara inversiones o descarga una plantilla para tus cuentas. Elige el recurso que necesitas y prueba tus propios datos.';
  const grupos = agrupar(lista,tipoDe);
  const navegacion = Object.entries(paises).filter(([codigo])=>catalogo.some(p=>p.pais===codigo)).map(([codigo,nombre])=>enlace('/'+codigo.toLowerCase()+'/',nombre)).join('');
  // A12.1 · el buscador va primero (visible sin desplazarse, también en móvil). Reserva su sitio desde el HTML para no
  // empujar la página al activarse; sin JavaScript no se muestra. Mientras se busca, se apartan los bloques de entrada.
  // A22 · en el índice general, filtro de país explícito (nunca deducido del idioma ni de la IP): el país elegido más
  // los recursos válidos en todos. Lo buscado no sale del navegador.
  const conPais = Object.entries(paises).filter(([codigo])=>catalogo.some(p=>p.pais===codigo));
  const filtroPais = pais ? '' : '<div class="find-pais"><label for="busqueda-pais">País</label><select id="busqueda-pais"><option value="">Todos los países</option>'+conPais.map(([c,n])=>'<option value="'+c+'">'+esc(n)+'</option>').join('')+'</select></div>';
  const buscador = '<noscript><style>.find{display:none}</style></noscript><div class="find" data-espera><div class="find-campos"><div class="find-texto"><label for="busqueda">Buscar en este catálogo</label><input type="search" id="busqueda" placeholder="Hipoteca, dividendos…" autocomplete="off"></div>'+filtroPais+'</div><p class="find-estado"><span role="status" id="coincidencias"></span> <button type="button" class="find-quitar" id="busqueda-quitar" hidden>Quitar filtros</button></p></div>';
  const secciones = Object.entries(tipos).filter(([clave])=>grupos.has(clave)).map(([clave,nombre])=>{
    const recursos = grupos.get(clave).sort((a,b)=>ORDEN_COLOR.indexOf(colorDe(a))-ORDEN_COLOR.indexOf(colorDe(b)) || a.grupo.localeCompare(b.grupo,'es') || a.titulo.localeCompare(b.titulo,'es'));   // catálogo 31-12 · agrupadas por categoría
    return '<section id="'+clave+'" data-listado><h2>'+nombre+'</h2>'+tarjetasCatalogo(recursos)+'</section>';
  });
  const franja = pais ? '' : '<aside class="hub-aurix"><p><strong>Estas calculadoras son gratis y funcionan sin cuenta.</strong> Si quieres ver tus números reales, Aurix junta toda tu cartera en un sitio y te dice de qué depende.</p><a class="cta-btn" href="'+irA('hub')+'">Crear cuenta gratis <span aria-hidden="true">→</span></a></aside>';
  const cuerpo = buscador+(pais?'':porTarea().replace('<nav ','<nav data-sin-busqueda '))+franja.replace('<aside ','<aside data-sin-busqueda ')+'<nav data-sin-busqueda aria-label="Recursos por país"><h2>Explorar por país</h2><div class="filter">'+(pais?enlace(hub,'Todos los países'):'')+navegacion+'</div></nav>'+
    '<nav aria-label="Tipos de recurso"><h2>Tipo de recurso</h2><div class="filter">'+Object.entries(tipos).filter(([clave])=>grupos.has(clave)).map(([clave,nombre])=>enlace('#'+clave,nombre)).join('')+'</div></nav><div class="space">'+secciones.join('\n')+'</div>';
  const variantes = [['es',hub], ...Object.keys(paises).filter(c=>catalogo.some(p=>p.pais===c)).map(c=>['es-'+c,'/'+c.toLowerCase()+'/']), ['x-default',hub]];
  const alternas = variantes.map(([idioma,path])=>'<link rel="alternate" hreflang="'+idioma+'" href="'+dominio+path+'">').join('\n');
  pagina({ruta,titulo,resumen,idioma:pais?'es-'+pais:'es',migas:pais?[...inicio,[paises[pais],ruta]]:inicio,cuerpo,schema:'CollectionPage',alternas,estilos:'<link rel="stylesheet" href="'+assets+'catalogo.css">',script:'<script type="module" src="'+assets+'busqueda.mjs"></script>'});
}
listado(catalogo);
for (const pais of Object.keys(paises)) {
  const items = catalogo.filter(p=>p.pais===pais);
  if (items.length) listado(items,pais);
}

pagina({ruta:metodologia,titulo:'Metodología y fuentes',resumen:'Cómo prepara Aurix las herramientas financieras, qué representan sus resultados y dónde consultar el dato oficial.',migas:[...inicio,['Metodología',metodologia]],cuerpo:`
<section class="article"><h2>De la pregunta al cálculo</h2><p>Cada herramienta indica los datos de entrada, su unidad y los supuestos que afectan al resultado. Los campos se abren con un ejemplo para que puedas reproducirlo. La fórmula del ejemplo y la que se ejecuta al editar los campos son la misma.</p>
<h3>País, fuente y fecha</h3><p>El equipo de Aurix edita este catálogo. Cada recurso identifica su fuente y, cuando corresponde, el país o ejercicio aplicable. Las tasas de ejemplo sirven para explorar escenarios. Para reproducir una oferta, utiliza los importes, el calendario y las condiciones de tu contrato. En las unidades indexadas, consulta el valor oficial de la fecha de tu operación.</p>
<h3>Qué datos salen del navegador</h3><p>Las calculadoras operan en tu dispositivo. Los importes, ingresos y deudas que escribes se quedan en la página. Solo contamos, de forma agregada y sin ningún dato tuyo, que una herramienta se ha usado. Los enlaces a la aplicación identifican el recurso de origen. Las plantillas se descargan para que guardes tus cuentas donde elijas.</p>
<h3>Interpretación y correcciones</h3><p>Los resultados son educativos y no constituyen asesoramiento financiero o fiscal. Las condiciones de tu entidad, los redondeos y tu situación personal pueden cambiar el resultado real. Si encuentras una diferencia, envía el enlace, el supuesto y el resultado esperado mediante ${enlace('https://app.aurixsystem.io/support.html?lang=es','soporte de Aurix')}. Utiliza cifras de ejemplo.</p></section>`});

// Páginas de resultado: sin contenido, fuera del sitemap y del índice de buscadores; sólo cargan la analítica de
// Vercel para que el uso real cuente como una visita a /herramientas/r/<id>/. Se regeneran enteras en cada ejecución.
rmSync(join(landing, hub, 'r'), { recursive: true, force: true });
for (const [m, ruta] of medibles) {
  mkdirSync(join(landing, m), { recursive: true });
  writeFileSync(join(landing, m, 'index.html'), '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow">' +
    '<link rel="canonical" href="' + dominio + ruta + '"><title>Resultado</title><script defer src="/_vercel/insights/script.js"></script></head><body></body></html>\n');
}

writeFileSync(join(landing, hub, 'descargas', 'rentabilidad-con-aportaciones-ejemplo.csv'), csvEjemplo);   // 01-01 · solo el ejemplo
const sitemap = join(landing,'sitemap.xml');
const anterior = readFileSync(sitemap,'utf8').replace(/\s*<!-- herramientas:inicio -->[\s\S]*?<!-- herramientas:fin -->/,'');
// 01-01 · A100-01 SEO-05: <lastmod> = la «Edición del …» que la propia página muestra (la fecha que la persona ve);
// las páginas sin edición (catálogo, portadas de país) no llevan lastmod en vez de una fecha inventada.
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const lastmod = r => {
  const m = readFileSync(join(landing, r, 'index.html'), 'utf8').match(/Edición del (\d{1,2}) de ([a-z]+) de (\d{4})/);
  return m && MESES.includes(m[2]) ? '<lastmod>' + m[3] + '-' + String(MESES.indexOf(m[2]) + 1).padStart(2, '0') + '-' + m[1].padStart(2, '0') + '</lastmod>' : '';
};
const bloque = '  <!-- herramientas:inicio -->\n'+[...rutas].sort().map(r=>'  <url><loc>'+dominio+r+'</loc>'+lastmod(r)+'</url>').join('\n')+'\n  <!-- herramientas:fin -->\n';
writeFileSync(sitemap,anterior.replace(/\s*<\/urlset>/,'\n'+bloque+'</urlset>'));
const slugs = catalogo.map(p=>p.slug).sort();
writeFileSync(join(landing,'../services/seo-resources.js'), '/* Generated by scripts/herramientas/generar.mjs */\nwindow.AURIX_SEO_RESOURCES = '+JSON.stringify(slugs)+';\n');
console.log(catalogo.length+' recursos, '+porId.size+' ideas implementadas, '+rutas.size+' URL en el sitemap, '+medibles.size+' páginas de resultado.');

// Noche 30-12 · Marketing · «¿Por dónde empiezo?»: orientación por situación en el catálogo de herramientas (ES).
// Módulo autónomo: solo datos y HTML. No lee ni escribe nada del generador; SEO lo importa y lo inserta una vez
// (contrato en ~/Desktop/Aurix-Noche-3012/marketing/ENTREGA.json). Sin JavaScript funciona entero con <details>
// nativos; orienta.mjs solo añade Escape, recuperar la situación abierta al volver y nada más. No guarda importes
// ni envía nada. Cada ejemplo está recalculado en orienta.test.mjs; cada destino debe existir en el build.

export const ORIENTA_VERSION = '1.0.0';
const H = '/herramientas/';

// Seis situaciones. El primer enlace es el primer cálculo; «Para seguir» solo lleva tareas distintas, y si no hace
// falta una tercera herramienta el recorrido termina antes.
export const SITUACIONES = [
  {
    id: 'dos-brokeres', tag: 'Dos brókeres', titulo: 'Tengo el mismo ETF en dos cuentas',
    ejemplo: '12,50 + 7,75 = 20,25 participaciones',
    nota: 'Comprueba antes que coinciden el ISIN, la clase y la moneda. Si un extracto actualiza al otro, sumarlos duplicaría parte del saldo.',
    primero: { texto: 'Sumar mis participaciones', url: H + 'calculadoras/sumar-mismo-etf-dos-brokeres/' },
    seguir: [
      { texto: 'Qué parte de mi cartera es ese ETF', url: H + 'calculadoras/peso-inversion-cartera/' },
      { texto: 'De cuántas posiciones depende mi cartera', url: H + 'calculadoras/concentracion-cartera/' },
    ],
  },
  {
    id: 'cierre-mensual', tag: 'Cierre del mes', titulo: 'Mi saldo ha subido. ¿Cuánto he ganado?',
    ejemplo: '10.000 € → 11.000 € con 1.200 € aportados = −200 €',
    nota: 'Es el cambio en euros sin contar lo que aportaste, si no hubo retiradas. No es una rentabilidad anual: para eso importa cuándo entró el dinero.',
    primero: { texto: 'Separar aportaciones y resultado', url: H + 'plantillas/cierre-mensual-cartera/' },
    seguir: [
      { texto: 'Qué posiciones movieron mi cartera', url: H + 'calculadoras/que-movio-tu-cartera/' },
    ],
  },
  {
    id: 'dos-fondos', tag: 'Fondos', titulo: 'Tengo dos fondos. ¿Se parecen?',
    ejemplo: 'Fondo A · 6 % en una empresa, fondo B · 4 % → esa empresa suma 4 puntos de solapamiento',
    nota: 'Usa pesos de la misma fecha. Para el solapamiento total hacen falta todas las posiciones de los dos fondos.',
    primero: { texto: 'Comparar mis dos fondos', url: H + 'calculadoras/solapamiento-fondos/' },
    seguir: [
      { texto: 'Cuánto tengo en una empresa sumando mis fondos', url: H + 'calculadoras/exposicion-indirecta/' },
    ],
  },
  {
    id: 'exposicion', tag: 'Exposición', titulo: 'Tengo acciones de una empresa que también está en mis fondos',
    ejemplo: '120 € + 3.000 € × 6 % + 2.000 € × 4 % = 380 €',
    nota: 'En una cartera de 10.000 € es un 3,8 %: si solo esa empresa cayera un 20 %, serían −76 €. Usa pesos de la misma fecha.',
    primero: { texto: 'Sumar mi exposición y simular una caída', url: H + 'calculadoras/exposicion-indirecta/' },
    seguir: [
      { texto: 'Comparar mis fondos entre sí', url: H + 'calculadoras/solapamiento-fondos/' },
    ],
  },
  {
    id: 'comisiones', tag: 'Comisiones', titulo: 'Pago una comisión cada vez que invierto',
    ejemplo: '3 € × 12 compras = 36 € al año; con 4 compras, 12 €',
    nota: 'Solo compara la comisión fija por compra. Si compras menos veces, el dinero puede pasar más tiempo sin invertir.',
    primero: { texto: 'Comparar frecuencias de compra', url: H + 'calculadoras/comision-compras-periodicas/' },
    seguir: [
      { texto: 'Lo que pago cada año por mantener el fondo', url: H + 'calculadoras/coste-comision-fondo/' },
    ],
  },
  {
    id: 'ahorro', tag: 'Ahorro', titulo: '¿Cuánto tiempo cubrirían mis ahorros?',
    ejemplo: '9.000 € ÷ 1.500 € al mes = 6 meses',
    nota: 'Supone gastos constantes y ningún ingreso. Cuenta también lo que pagas una vez al año.',
    primero: { texto: 'Calcular mis meses de autonomía', url: H + 'calculadoras/meses-de-autonomia/' },
    seguir: [
      { texto: 'Los gastos que llegan una vez al año', url: H + 'plantillas/gastos-irregulares-anuales/' },
      { texto: 'Cuándo vence lo que no tengo disponible hoy', url: H + 'plantillas/calendario-vencimientos/' },
    ],
  },
];

// Variante B: estas tres a la vista (prioridad comercial: brókeres, cierre y exposición).
export const DESTACADAS = ['dos-brokeres', 'cierre-mensual', 'exposicion'];

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  // Cifra y unidad nunca se separan al partir la línea («3,8 %», «380 €»).
  .replace(/(\d) (%|€|puntos|meses|participaciones|compras)/g, '$1\u00a0$2');

function situacion(s) {
  const seguir = s.seguir.length
    ? '<p class="ori-sig">Para seguir</p><ul class="ori-mas">' + s.seguir.map(l => '<li><a href="' + esc(l.url) + '">' + esc(l.texto) + '</a></li>').join('') + '</ul>'
    : '';
  return '<li><details class="ori-sit" name="ori-sit" data-ori="' + esc(s.id) + '"><summary><small>' + esc(s.tag) + '</small><span>' + esc(s.titulo) + '</span></summary>'
    + '<div class="ori-cuerpo"><p class="ori-ej"><span class="ori-ej-k">Ejemplo</span> ' + esc(s.ejemplo) + '</p><p class="ori-nota">' + esc(s.nota) + '</p>'
    + '<a class="ori-ir" href="' + esc(s.primero.url) + '">' + esc(s.primero.texto) + ' <span aria-hidden="true">→</span></a>' + seguir + '</div></details></li>';
}

// variante 'a': una entrada compacta que despliega las seis. 'b': tres a la vista y «Ver las seis situaciones».
// `assets` es la ruta pública de los recursos (por defecto la del catálogo).
export function orientaHtml({ variante = 'a', assets = '/herramientas/assets/' } = {}) {
  const css = '<link rel="stylesheet" href="' + esc(assets) + 'orienta.css">';
  const js = '<script type="module" src="' + esc(assets) + 'orienta.mjs"></script>';
  const lista = l => '<ul class="ori-lista">' + l.map(situacion).join('') + '</ul>';
  if (variante === 'b') {
    const top = SITUACIONES.filter(s => DESTACADAS.includes(s.id)), resto = SITUACIONES.filter(s => !DESTACADAS.includes(s.id));
    return css + '<section class="ori ori-b" data-sin-busqueda aria-labelledby="ori-t"><h2 id="ori-t" class="ori-t">¿Por dónde empiezo?</h2>'
      + '<p class="ori-sub">Elige lo que te pasa: verás un ejemplo y el primer cálculo.</p>' + lista(top)
      + '<details class="ori-todas"><summary>Ver las seis situaciones</summary>' + lista(resto) + '</details></section>' + js;
  }
  return css + '<section class="ori ori-a" data-sin-busqueda aria-labelledby="ori-t"><details class="ori-entrada"><summary><span class="ori-txt"><span id="ori-t" class="ori-t">¿Por dónde empiezo?</span> <span class="ori-sub">Seis situaciones con un ejemplo y el primer cálculo</span></span></summary>'
    + lista(SITUACIONES) + '</details></section>' + js;
}

// M2 · qué decir DESPUÉS del resultado en cada herramienta de entrada (datos para SEO, por slug). Ningún texto
// promete importación automática, sincronización, histórico ni Premium gratis. Una sola llamada principal.
export const DESPUES = {
  'sumar-mismo-etf-dos-brokeres': {
    intencion: 'Juntar en una cifra el mismo ETF que tengo en dos brókeres.',
    respuesta: 'El total de participaciones y su valor, comprobando ISIN, clase y moneda.',
    limitacion: 'Si un extracto ya incluye al otro, sumar duplica. No dice qué peso tiene en la cartera.',
    siguiente: 'Ya tienes el total. ¿Qué parte de tu cartera representa?',
    cta: 'Calcular su peso en mi cartera', destino: H + 'calculadoras/peso-inversion-cartera/',
    aurix: { cta: 'Ver mi reparto en Aurix', ayuda: 'Añade tus posiciones para ver cuánto pesa cada inversión.', destino: H + 'ir/sumar-mismo-etf-dos-brokeres/' },
  },
  'cierre-mensual-cartera': {
    intencion: 'Saber cuánto ha cambiado mi cartera este mes sin contar lo que aporté.',
    respuesta: 'El cambio en euros separado de aportaciones y retiradas.',
    limitacion: 'Es una diferencia en euros, no una rentabilidad anual ni una TIR.',
    siguiente: 'El cambio sin aportaciones está en euros. Para entenderlo, revisa qué posiciones subieron o bajaron.',
    cta: 'Ver qué posiciones lo movieron', destino: H + 'calculadoras/que-movio-tu-cartera/',
    aurix: null,
  },
  'solapamiento-fondos': {
    intencion: 'Saber si dos fondos que tengo invierten en lo mismo.',
    respuesta: 'El solapamiento por mínimos de las posiciones comunes.',
    limitacion: 'Necesita pesos de la misma fecha y las listas completas de posiciones.',
    siguiente: 'Una empresa puede aparecer en los dos fondos y también en tus acciones.',
    cta: 'Sumar mi exposición a esa empresa', destino: H + 'calculadoras/exposicion-indirecta/',
    aurix: null,
  },
  'exposicion-indirecta': {
    intencion: 'Saber cuánto tengo en una empresa sumando acciones directas y fondos.',
    respuesta: 'La exposición total en euros y su peso en la cartera.',
    limitacion: 'Pesos manuales de la misma fecha; no se actualizan solos.',
    siguiente: '¿Qué cambiaría en tu cartera si solo se moviera esta empresa?',
    cta: 'Probar una caída en el simulador de esta página', destino: '#impacto',
    aurix: null,
  },
  'comision-compras-periodicas': {
    intencion: 'Saber cuánto me cuesta al año la comisión fija de cada compra.',
    respuesta: 'El coste anual según la frecuencia, con la misma aportación total.',
    limitacion: 'No incluye la comisión de gestión del fondo, que se paga cada año aunque no compres.',
    siguiente: 'Elige una frecuencia y comprueba cuánto pagarías también por mantener el fondo.',
    cta: 'Calcular el coste anual del fondo', destino: H + 'calculadoras/coste-comision-fondo/',
    aurix: null,
  },
  'meses-de-autonomia': {
    intencion: 'Saber cuántos meses cubriría mi ahorro sin ingresos.',
    respuesta: 'Los meses que dura el ahorro disponible con un gasto mensual constante.',
    limitacion: 'No cuenta los gastos que se pagan una vez al año ni lo que vence más adelante.',
    siguiente: 'Comprueba si has contado los gastos que se pagan una vez al año.',
    cta: 'Revisar mis gastos anuales', destino: H + 'plantillas/gastos-irregulares-anuales/',
    aurix: null,
  },
};

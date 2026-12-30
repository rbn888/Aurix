import { mostrar } from './calculo.mjs';
import { usoReal, sinUso } from './medicion.mjs';
import { comaDecimal, milesAmbiguo } from './interaccion.mjs';
// A22 · Simulador de interés compuesto: seis preguntas sobre la misma proyección (capital final, aportación, plazo,
// tasa, capital inicial y retirada), tasa efectiva o nominal, tabla de cada mes, comparación de dos escenarios, CSV e
// impresión. Proyección orientativa con tasa constante: no es una cotización ni contabilidad. Todo ocurre en el
// navegador; nada se envía ni se guarda en la dirección.

export const MODOS = {
  saldo: 'Capital final',
  cuota: 'Aportación mensual necesaria',
  tiempo: 'Tiempo hasta la meta',
  tasa: 'Tasa anual necesaria',
  inicio: 'Capital inicial necesario',
  retiro: 'Retirada mensual posible',
};
// Qué datos pide cada pregunta (el resto de campos se ocultan, pero conservan lo escrito).
export const PIDE = {
  saldo: ['capital', 'aporte', 'tasa', 'anos'],
  cuota: ['meta', 'capital', 'tasa', 'anos'],
  tiempo: ['meta', 'capital', 'aporte', 'tasa'],
  tasa: ['meta', 'capital', 'aporte', 'anos'],
  inicio: ['meta', 'aporte', 'tasa', 'anos'],
  retiro: ['capital', 'meta', 'tasa', 'anos'],
};
const MAX_MESES = 1200, TASA_MIN = -95, TASA_MAX = 100;
const decimalesDe = moneda => (moneda === 'CLP' ? 0 : 2);

// Tasa mensual equivalente. Efectiva: (1 + anual)^(1/12) − 1, la misma conversión que el resto de calculadoras.
// Nominal: anual ÷ 12 (capitalización mensual).
export const mensualDe = (tasa, tipo) => (tipo === 'nominal' ? tasa / 1200 : Math.expm1(Math.log1p(tasa / 100) / 12));
const efectivaDe = i => Math.expm1(12 * Math.log1p(i)) * 100;
// Saldo tras n meses con capital p al inicio y una aportación c cada mes (c < 0 = retirada): al final de cada mes, o al
// principio si inicio es verdadero (A24: entonces cada aportación rinde un mes más).
export function saldoTras(n, i, p, c, inicio = false) {
  const a = n * Math.log1p(i);
  return p * Math.exp(a) + c * (i === 0 ? n : Math.expm1(a) / i) * (inicio ? 1 + i : 1);
}

// Entrada en unidades de la moneda (no céntimos); tasa en puntos porcentuales; plazo en meses.
export function proyectar({ modo = 'saldo', capital = 0, aporte = 0, tasa = 0, tipo = 'efectiva', meses = 120, meta = 0, moneda = 'EUR', momento = 'final' }) {
  const fallo = t => { throw new RangeError(t); };
  if (!MODOS[modo]) fallo('Elige qué quieres calcular.');
  if (tipo !== 'efectiva' && tipo !== 'nominal') fallo('Elige el tipo de tasa.');
  if (momento !== 'final' && momento !== 'inicio') fallo('Elige cuándo aportas.');
  const ini = momento === 'inicio';
  const f = 10 ** decimalesDe(moneda), arriba = x => Math.max(0, Math.ceil(x * f - 1e-7) / f), abajo = x => Math.max(0, Math.floor(x * f + 1e-7) / f);
  const pide = PIDE[modo];
  if (pide.includes('anos') && (!Number.isInteger(meses) || meses < 1 || meses > MAX_MESES)) fallo('El plazo debe ser de 1 a 100 años.');
  if (pide.includes('tasa') && (tasa < TASA_MIN || tasa > TASA_MAX)) fallo('La tasa debe estar entre −95 % y 100 %.');
  if (pide.includes('meta') && modo !== 'retiro' && !(meta > 0)) fallo('Indica la meta que quieres alcanzar.');
  let i = mensualDe(tasa, tipo), n = meses, p = capital, c = aporte, aviso = '';
  if (modo === 'tiempo') {
    if (saldoTras(0, i, p, c, ini) >= meta) { n = 0; aviso = 'Ya tienes la meta cubierta con el capital inicial.'; }
    else {
      for (n = 1; n <= MAX_MESES && saldoTras(n, i, p, c, ini) < meta - 1e-9; n++);
      if (n > MAX_MESES) fallo(c > 0 || (p > 0 && i > 0) ? 'Con estos datos no alcanzas la meta en 100 años.' : 'Sin aportación ni rentabilidad positiva el saldo no crece: la meta no se alcanza.');
    }
  }
  if (modo === 'tasa') {
    if (!(p > 0) && !(c > 0)) fallo('Hace falta un capital inicial o una aportación para estimar la tasa.');
    const prueba = t => saldoTras(n, mensualDe(t, tipo), p, c, ini);
    if (meta < prueba(TASA_MIN) - 1e-7) fallo('Con estos datos la meta se alcanza incluso perdiendo un 95 % al año: no hay una tasa necesaria.');
    if (meta > prueba(TASA_MAX) + 1e-7) fallo('Haría falta más de un 100 % anual: la tasa necesaria queda fuera de lo que simula esta calculadora.');
    let bajo = TASA_MIN, alto = TASA_MAX;
    for (let k = 0; k < 100; k++) { const m = (bajo + alto) / 2; if (prueba(m) < meta) bajo = m; else alto = m; }
    tasa = (bajo + alto) / 2; i = mensualDe(tasa, tipo);
  }
  const base = saldoTras(n, i, 1, 0), factor = saldoTras(n, i, 0, 1, ini);
  if (modo === 'cuota') { c = arriba((meta - p * base) / factor); if (c === 0) aviso = 'El capital inicial ya alcanza la meta en ese plazo: no hace falta aportar.'; }
  if (modo === 'inicio') { p = arriba((meta - c * factor) / base); if (p === 0) aviso = 'Las aportaciones ya alcanzan la meta en ese plazo: no hace falta capital inicial.'; }
  if (modo === 'retiro') {
    if (!(p > 0)) fallo('Indica el capital con el que empiezas a retirar.');
    if (p * base < meta - 1e-7) fallo('El saldo final que quieres conservar es mayor que lo que alcanza tu capital sin retirar nada.');
    c = -abajo((p * base - meta) / factor);
  }
  const saldo = saldoTras(n, i, p, c, ini);
  if (![saldo, p, c, p + n * c].every(x => Number.isFinite(x) && Math.abs(x) < 1e15)) fallo('La proyección supera el límite de precisión. Reduce el plazo o los importes.');
  const serie = [];
  for (let k = 0; k <= n; k++) { const s = saldoTras(k, i, p, c, ini), neto = p + c * k; serie.push({ mes: k, neto, saldo: s, interes: s - neto }); }
  const valor = { saldo, cuota: c, tiempo: n, tasa, inicio: p, retiro: -c }[modo];
  return { modo, moneda, tipo, momento, tasa, mensual: i, efectiva: efectivaDe(i), meses: n, capital: p, aporte: c, meta, saldo, neto: p + c * n, interes: saldo - (p + c * n), serie, valor, aviso };
}

// ── Textos (los mismos en el HTML inicial y en el navegador) ───────────────────────────────────────────────────────
const pct = (v, d = 2) => new Intl.NumberFormat('es', { maximumFractionDigits: d, useGrouping: 'always' }).format(v) + ' %';
export const dinero = (v, moneda) => mostrar(Math.abs(v) < 0.5 / 10 ** decimalesDe(moneda) ? 0 : v, 'dinero', moneda);
export function plazoTexto(n) {
  const a = Math.floor(n / 12), m = n % 12, partes = [];
  if (a) partes.push(a + (a === 1 ? ' año' : ' años'));
  if (m || !a) partes.push(m + (m === 1 ? ' mes' : ' meses'));
  return partes.join(' y ');
}
export function tasaTexto(r) {
  return r.tipo === 'nominal'
    ? pct(r.tasa) + ' nominal anual, capitalizado cada mes (' + pct(r.efectiva) + ' efectivo)'
    : pct(r.tasa) + ' efectivo anual';
}
// Filas del resultado: [etiqueta, texto]. La primera es la cifra principal.
export function filasDe(r) {
  const d = v => dinero(v, r.moneda);
  const principal = {
    saldo: [MODOS.saldo, d(r.saldo)],
    cuota: [MODOS.cuota, d(r.aporte)],
    tiempo: [MODOS.tiempo, r.meses === 0 ? 'Ya la tienes' : plazoTexto(r.meses)],
    tasa: [MODOS.tasa, pct(r.tasa)],
    inicio: [MODOS.inicio, d(r.capital)],
    retiro: [MODOS.retiro, d(-r.aporte)],
  }[r.modo];
  const filas = [principal];
  if (r.modo === 'retiro') {
    filas.push(['Retirado en total', d(-r.aporte * r.meses)], ['Te queda al final', d(r.saldo)], ['Rendimiento acumulado', d(r.saldo - r.capital - r.aporte * r.meses)]);
  } else {
    if (r.modo !== 'saldo') filas.push(['Capital final', d(r.saldo)]);
    filas.push(['Capital aportado', d(r.neto)], ['Interés acumulado', d(r.interes)]);
  }
  return filas;
}
export const detalleDe = r => (r.aviso ? r.aviso + ' ' : '') + 'Con un ' + tasaTexto(r) + (r.modo === 'tiempo' ? '' : ', durante ' + plazoTexto(r.meses)) + (r.momento === 'inicio' && r.aporte ? ', aportando al principio de cada mes' : '') + '.';

// A23 · «¿Por qué dos simuladores me dan cifras distintas?»: la misma tasa leída con la otra convención (efectiva ↔ nominal
// con capitalización mensual). Solo para el capital final y una tasa distinta de 0; mismo motor, ninguna fórmula nueva.
export function otraConvencion(r) {
  if (r.modo !== 'saldo' || r.tasa === 0) return null;
  const otro = proyectar({ modo: 'saldo', capital: r.capital, aporte: r.aporte, tasa: r.tasa, tipo: r.tipo === 'efectiva' ? 'nominal' : 'efectiva', meses: r.meses, moneda: r.moneda, momento: r.momento });
  return { tipo: otro.tipo, saldo: otro.saldo, dif: otro.saldo - r.saldo };
}
export function otraTexto(r) {
  const o = otraConvencion(r);
  if (!o) return '';
  const como = o.tipo === 'nominal' ? 'nominal (capitalizado cada mes)' : 'efectivo anual';
  return '¿Otro simulador te da otra cifra? Si el mismo ' + pct(r.tasa) + ' fuera ' + como + ', saldrían ' + dinero(o.saldo, r.moneda) + ': ' + dinero(Math.abs(o.dif), r.moneda) + (o.dif >= 0 ? ' más' : ' menos') + '. Comprueba qué tipo de tasa usa cada uno antes de comparar.';
}

// Un punto por año (y el último mes si el plazo no es de años completos).
export const anualDe = r => r.serie.filter(x => x.mes % 12 === 0 && x.mes > 0 || x.mes === r.meses && x.mes > 0);

// Barras por año (aportado e interés) y la etiqueta del año de cada una. Con muchos años solo se rotulan algunos
// (como mucho 10, siempre el último), para que se lean también a 320 px.
export function graficoDe(r) {
  const puntos = anualDe(r), maximo = Math.max(...puntos.map(x => Math.max(x.saldo, x.neto)), 1), barras = [];
  const r2 = v => Math.round(v * 100) / 100;
  puntos.forEach((x, k) => {
    const base = Math.max(0, Math.min(x.neto, x.saldo)) / maximo * 100, alto = Math.max(0, x.saldo - Math.max(0, x.neto)) / maximo * 100;
    barras.push({ x: k * 10 + 1.5, y: r2(100 - base), alto: r2(base), clase: 'sim-aportado' });
    if (alto > 0) barras.push({ x: k * 10 + 1.5, y: r2(100 - base - alto), alto: r2(alto), clase: 'sim-interes' });
  });
  const cada = Math.ceil(puntos.length / 10);
  const etiquetas = puntos.map((x, k) => (k + 1) % cada === 0 || k === puntos.length - 1 ? new Intl.NumberFormat('es', { maximumFractionDigits: 1 }).format(x.mes / 12) : '');
  return { ancho: puntos.length * 10, barras, etiquetas };
}

export function csvDe(r) {
  const num = v => (Math.round(v * 100) / 100).toFixed(decimalesDe(r.moneda)).replace('.', ',');
  const cab = ['# Aurix · proyección de interés compuesto (orientativa, tasa constante)', '# Moneda: ' + r.moneda, '# Tasa: ' + tasaTexto(r).replace(/ /g, ' '), '# Pregunta: ' + MODOS[r.modo], '# Aportación o retirada al ' + (r.momento === 'inicio' ? 'principio' : 'final') + ' de cada mes; sin impuestos ni comisiones', 'Mes;' + (r.modo === 'retiro' ? 'Capital neto (inicial − retirado)' : 'Capital aportado') + ';Saldo;Interés acumulado'];
  return cab.concat(r.serie.map(x => [x.mes, num(x.neto), num(x.saldo), num(x.interes)].join(';'))).join('\r\n') + '\r\n';
}

// ── Interfaz (solo en el navegador) ─────────────────────────────────────────────────────────────────────────────
function iniciar() {
  const raiz = document.querySelector('#simulador');
  if (!raiz) return;
  const $ = s => raiz.querySelector(s);
  const campo = k => raiz.querySelector('[data-k="' + k + '"]');
  const estado = $('[data-estado]'), principal = $('[data-veredicto]'), lista = $('[data-filas-res]'), extras = $('[data-extras]');
  const comparacion = $('[data-comparacion]'), fijar = $('[data-fijar]');
  let actual = null, fijado = null, tocado = false;
  const el = (t, clase, texto) => { const n = document.createElement(t); if (clase) n.className = clase; if (texto !== undefined) n.textContent = texto; return n; };

  function leer() {
    const modo = campo('modo').value, pide = PIDE[modo];
    raiz.querySelectorAll('[data-campo-de]').forEach(c => { c.hidden = !pide.includes(c.dataset.campoDe); });
    $('[data-meta-label]').textContent = modo === 'retiro' ? 'Saldo que quieres conservar al final' : 'Meta que quieres alcanzar';
    const tipo = campo('tipo').value;
    $('[data-tipo-nota]').textContent = tipo === 'nominal' ? 'Tasa nominal: se divide entre 12 y se capitaliza cada mes, así que en un año rinde algo más que su cifra.' : 'Tasa efectiva: lo que crece el dinero en un año completo.';
    const num = k => {
      const c = campo(k);
      if (!pide.includes(k)) return 0;
      const nombre = '«' + c.labels[0].textContent + '»';
      if (c.validity.badInput || c.value === '') throw new Error('Escribe un número en ' + nombre + '.');
      if (c.validity.rangeUnderflow) throw new Error(nombre + ' no puede ser menor que ' + c.min + '.');
      if (c.validity.rangeOverflow) throw new Error(nombre + ' no puede ser mayor que ' + Number(c.max).toLocaleString('es') + '.');
      if (c.validity.stepMismatch) throw new Error(k === 'anos' ? nombre + ' solo admite años completos.' : nombre + ' admite como máximo dos decimales.');
      const dudoso = milesAmbiguo(c); if (dudoso) throw new Error(dudoso);
      return Number(c.value);
    };
    return { modo, tipo, momento: campo('momento').value, moneda: campo('moneda').value, capital: num('capital'), aporte: num('aporte'), tasa: num('tasa'), meses: num('anos') * 12, meta: num('meta') };
  }

  function tablaAnual(r) {
    const t = el('table'), cab = t.createTHead().insertRow();
    const nombres = ['Año', r.modo === 'retiro' ? 'Capital neto' : 'Aportado', 'Saldo', 'Interés acumulado'];
    nombres.forEach(h => { const th = el('th', '', h); th.scope = 'col'; cab.append(th); });
    const cuerpo = t.createTBody();
    for (const x of anualDe(r)) {
      const tr = cuerpo.insertRow();
      [x.mes % 12 ? plazoTexto(x.mes) : String(x.mes / 12), dinero(x.neto, r.moneda), dinero(x.saldo, r.moneda), dinero(x.interes, r.moneda)].forEach((v, i) => { const td = tr.insertCell(); td.textContent = v; td.dataset.label = nombres[i]; });
    }
    return t;
  }
  // Barras por año: aportado e interés. Solo ilustra la tabla; no es un gráfico de precios. Mismo marcado que el HTML.
  function grafico(r) {
    const g = graficoDe(r), ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + g.ancho + ' 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true'); svg.classList.add('sim-barras');
    for (const b of g.barras) { const n = document.createElementNS(ns, 'rect'); n.setAttribute('x', b.x); n.setAttribute('width', 7); n.setAttribute('y', b.y); n.setAttribute('height', b.alto); n.classList.add(b.clase); svg.append(n); }
    const ejes = el('div', 'sim-ejes'); ejes.setAttribute('aria-hidden', 'true'); ejes.style.setProperty('--n', g.etiquetas.length);
    ejes.append(...g.etiquetas.map(t => el('span', '', t)));
    const titulo = el('p', 'sim-eje-t small', 'Años'); titulo.setAttribute('aria-hidden', 'true');
    return [svg, ejes, titulo];
  }

  function pintarComparacion() {
    comparacion.replaceChildren();
    comparacion.hidden = !fijado;
    $('[data-cmp-intro]').hidden = !!fijado;
    fijar.textContent = fijado ? 'Fijar el actual' : 'Fijar este escenario';
    if (!fijado) { $('[data-cmp-intro]').after(fijar); return; }
    const filasSupuestos = r => [MODOS[r.modo], r.momento === 'inicio' ? 'Al principio del mes' : 'Al final del mes', r.moneda, PIDE[r.modo].includes('capital') || r.modo === 'inicio' ? dinero(r.capital, r.moneda) : '—', r.modo === 'retiro' ? '−' + dinero(-r.aporte, r.moneda) + ' al mes' : dinero(r.aporte, r.moneda) + ' al mes', tasaTexto(r), plazoTexto(r.meses), r.meta ? dinero(r.meta, r.moneda) : '—', filasDe(r)[0][1], dinero(r.saldo, r.moneda)];
    const etiquetas = ['Qué se calcula', 'Cuándo se aporta', 'Moneda', 'Capital inicial', 'Aportación o retirada', 'Tasa', 'Plazo', 'Meta o saldo final', 'Resultado', 'Capital final'];
    // La diferencia, en grande: es lo que se viene a mirar.
    const dif = el('p', 'sim-dif');
    if (!actual) dif.append(el('span', '', 'Corrige los datos actuales para compararlos.'));
    else if (actual.moneda !== fijado.moneda) dif.append(el('span', '', 'Los dos escenarios están en monedas distintas: no se restan importes ni se convierten.'));
    else {
      const d = actual.saldo - fijado.saldo;
      dif.append(el('strong', d > 0.004 ? 'sube' : d < -0.004 ? 'baja' : '', (d > 0.004 ? '+' : d < -0.004 ? '−' : '') + dinero(Math.abs(d), actual.moneda)), el('span', '', ' de capital final con el escenario actual frente al fijado'));
    }
    const t = el('table'), cab = t.createTHead().insertRow();
    ['', 'Fijado', 'Actual'].forEach(x => { const th = el('th', '', x); th.scope = 'col'; cab.append(th); });
    const cuerpo = t.createTBody(), a = filasSupuestos(fijado), b = actual ? filasSupuestos(actual) : etiquetas.map(() => '—');
    etiquetas.forEach((e, i) => { const tr = cuerpo.insertRow(), th = el('th', '', e); th.scope = 'row'; tr.append(th); [a[i], b[i]].forEach((v, j) => { const td = tr.insertCell(); td.textContent = v; td.dataset.label = j ? 'Actual' : 'Fijado'; if (a[i] !== b[i]) td.classList.add('sim-cambia'); }); });
    const envoltura = el('div', 'scroll'); envoltura.append(t);
    const quitar = el('button', 'sim-btn', 'Quitar la comparación'); quitar.type = 'button'; quitar.dataset.quitarComparacion = '';
    const botones = el('div', 'sim-cmp-botones'); botones.append(fijar, quitar);   // la diferencia va primero; los botones, al final
    comparacion.append(dif, envoltura, el('p', 'small', 'Las celdas resaltadas son los datos que cambian.'), botones);
  }

  function pintar() {
    try {
      const r = proyectar(leer());
      actual = r;
      const [pre, titulo] = filasDe(r)[0];
      principal.replaceChildren(el('span', 'v-pre', pre), el('strong', 'v-titulo', titulo), el('span', 'v-detalle', detalleDe(r)));
      lista.replaceChildren(...filasDe(r).slice(1).map(([dt, dd]) => { const d = el('div'); d.append(el('dt', '', dt), el('dd', '', dd)); return d; }));
      const otra = $('[data-otra]'); otra.textContent = otraTexto(r); otra.hidden = !otra.textContent;
      principal.hidden = false; extras.hidden = r.meses === 0; estado.textContent = '';
      if (r.meses > 0) {
        $('[data-grafico]').replaceChildren(...grafico(r));
        $('[data-anual]').replaceChildren(tablaAnual(r));
        const mensual = $('[data-mensual]'); if (mensual.open) pintarMensual(); else mensual.querySelector('[data-tabla-mensual]').replaceChildren();
      }
      if (tocado) usoReal();
    } catch (e) {
      actual = null; sinUso();
      $('[data-otra]').hidden = true;
      principal.hidden = true; lista.replaceChildren(); extras.hidden = true; estado.textContent = e.message;   // sin cifras de antes tras un error
    }
    pintarComparacion();
  }
  function pintarMensual() {
    if (!actual) return;
    const t = el('table'), cab = t.createTHead().insertRow(), nombres = ['Mes', actual.modo === 'retiro' ? 'Capital neto' : 'Aportado', 'Saldo', 'Interés acumulado'];
    nombres.forEach(h => { const th = el('th', '', h); th.scope = 'col'; cab.append(th); });
    const cuerpo = t.createTBody();
    for (const x of actual.serie.slice(1)) { const tr = cuerpo.insertRow(); [String(x.mes), dinero(x.neto, actual.moneda), dinero(x.saldo, actual.moneda), dinero(x.interes, actual.moneda)].forEach((v, i) => { const td = tr.insertCell(); td.textContent = v; td.dataset.label = nombres[i]; }); }
    const envoltura = el('div', 'scroll'); envoltura.append(t);
    $('[data-tabla-mensual]').replaceChildren(envoltura);
  }

  raiz.addEventListener('input', () => { tocado = true; pintar(); });
  raiz.addEventListener('change', e => { if (e.target.matches('select')) { tocado = true; pintar(); } });
  $('[data-mensual]').addEventListener('toggle', e => { if (e.target.open) pintarMensual(); });
  raiz.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('[data-fijar]')) { if (actual) { fijado = actual; pintarComparacion(); const d = comparacion.querySelector('.sim-dif'); d?.setAttribute('tabindex', '-1'); d?.focus(); } }
    else if (b.matches('[data-quitar-comparacion]')) { fijado = null; pintarComparacion(); fijar.focus(); }
    else if (b.matches('[data-csv]')) {
      if (!actual) return;
      const url = URL.createObjectURL(new Blob(['﻿' + csvDe(actual)], { type: 'text/csv;charset=utf-8' }));
      const a = el('a'); a.href = url; a.download = 'aurix-interes-compuesto.csv'; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    else if (b.matches('[data-imprimir]')) window.print();
  });
  // En móvil la tabla anual empieza plegada (el gráfico ya resume); en escritorio, abierta como en el HTML.
  if (matchMedia('(max-width: 46rem)').matches) raiz.querySelectorAll('[data-plegable-movil]').forEach(d => { d.open = false; });
  comaDecimal(raiz);
  raiz.querySelector('fieldset').disabled = false;
  raiz.querySelectorAll('[data-sin-js]').forEach(n => n.remove());
  raiz.querySelectorAll('button[hidden]').forEach(n => { n.hidden = false; });
  pintar();
}
if (typeof document !== 'undefined') iniciar();

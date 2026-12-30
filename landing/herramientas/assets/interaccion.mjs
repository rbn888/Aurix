import { mostrar, veredicto } from './calculo.mjs';
import { usoReal, sinUso } from './medicion.mjs';

// AUR-031 · Coma decimal. Chrome descarta en silencio la «,» en un campo numérico («12486,5» pasaba a 124865 y el
// resultado salía mal, sin error). Se convierte en punto al escribirla o pegarla; un número con separador de miles
// («12.486,50») se sigue rechazando con su mensaje, nunca se reinterpreta. (A22 · compartido con el simulador.)
export function comaDecimal(panel) {
  const numerico = e => e.target instanceof HTMLInputElement && e.target.type === 'number';
  panel.addEventListener('keydown', e => {
    if (e.key === ',' && numerico(e) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); document.execCommand('insertText', false, '.'); }
  });
  panel.addEventListener('paste', e => {
    const texto = (e.clipboardData && e.clipboardData.getData('text')) || '';
    if (numerico(e) && /^\s*[+-]?\d+,\d+\s*$/.test(texto)) { e.preventDefault(); document.execCommand('insertText', false, texto.trim().replace(',', '.')); }
  });
}

// A22 · «12.000» en un campo numérico vale 12 para el navegador, pero quien lo escribe puede querer decir doce mil.
// Si el campo no admite tres decimales, no se adivina: se pide escribirlo sin ambigüedad. («0.001» o «12.5» no lo son.)
export function milesAmbiguo(campo) {
  if (campo.type !== 'number' || !/^[+-]?[1-9]\d{0,2}\.\d{3}$/.test(campo.value)) return null;
  const paso = String(campo.step || '1'), decimales = paso === 'any' ? 99 : (paso.split('.')[1] || '').length;
  if (decimales >= 3) return null;
  const [entero, resto] = campo.value.replace(/^[+-]/, '').split('.');
  return '«' + campo.value + '» en «' + campo.labels[0].textContent + '» puede ser ' + entero + ' o ' + entero + resto + '. Escribe ' + entero + resto + ' si son ' + entero + ' mil, o ' + entero + ' si no.';
}

export function activar(calcular, comparador) {
  const panel = document.querySelector('#calculadora');
  // El orden de los argumentos es el de la fórmula (v0, v1…), no el de la pantalla: los ajustes opcionales se pintan aparte.
  const campos = [...panel.querySelectorAll('[data-campo]')].sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
  const moneda = panel.querySelector('#moneda');
  const resultado = panel.querySelector('dl');
  const error = panel.querySelector('[role="status"]');
  const veredictoEl = panel.querySelector('[data-veredicto]');
  const opciones = panel.querySelector('[data-opciones]');
  let medido = false;

  function elemento(etiqueta, clase, texto) {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
  }

  function pintarPrincipal(filas, divisa, idioma) {
    let pre, titulo, detalle;
    if (comparador) {
      const v = veredicto(filas, comparador, divisa, idioma);
      if (!v) return;
      [pre, titulo, detalle] = [v.pre || 'Con estos datos', v.titulo, v.detalle];
      opciones.replaceChildren(...comparador.filas.map((indice, posicion) => {
        const [etiqueta, valor, unidad] = filas[indice];
        const tarjeta = elemento('div', 'opt' + (posicion === v.ganador ? ' gana' : ''));
        tarjeta.append(elemento('span', 'opt-n', etiqueta), elemento('strong', 'opt-v', mostrar(valor, unidad, divisa, idioma)));
        if (posicion === v.ganador) tarjeta.append(elemento('em', 'badge', v.etiqueta));
        return tarjeta;
      }));
      opciones.hidden = false;
    } else {
      [pre, titulo, detalle] = [filas[0][0], mostrar(filas[0][1], filas[0][2], divisa, idioma), ''];
    }
    veredictoEl.replaceChildren(elemento('span', 'v-pre', pre), elemento('strong', 'v-titulo', titulo), elemento('span', 'v-detalle', detalle));
    veredictoEl.hidden = false;
  }

  function mensaje(campo) {
    const v = campo.validity;
    const nombre = '«' + campo.labels[0].textContent + '»';
    const f = n => new Intl.NumberFormat('es', { maximumFractionDigits: 6, useGrouping: 'always' }).format(Number(n));
    if (campo.type === 'date' && (v.valueMissing || v.badInput)) return 'Indica una fecha en ' + nombre + '.';
    if (campo.type === 'date' && (v.rangeUnderflow || v.rangeOverflow)) return 'Revisa la fecha de ' + nombre + '.';
    if (v.valueMissing || v.badInput) return 'Escribe un número en ' + nombre + '.';
    if (v.rangeUnderflow) return nombre + ' no puede ser menor que ' + f(campo.min) + '.';
    if (v.rangeOverflow) return nombre + ' no puede ser mayor que ' + f(campo.max) + '.';
    if (v.stepMismatch) {
      const paso = Number(campo.step) || 1;
      if (Number.isInteger(paso)) return nombre + ' solo admite números enteros.';
      const decimales = (String(paso).split('.')[1] || '').length;
      return nombre + ' admite como máximo ' + decimales + ' decimales.';
    }
    return 'Revisa ' + nombre + '.';
  }

  function actualizar() {
    try {
      const invalido = campos.find(campo => !campo.validity.valid);
      if (invalido) throw new Error(mensaje(invalido));
      const dudoso = campos.map(milesAmbiguo).find(Boolean);
      if (dudoso) throw new Error(dudoso);
      const filas = calcular(...campos.map(campo => campo.type === 'date' ? Date.parse(campo.value + 'T00:00:00Z') / 864e5 : Number(campo.value)));
      const divisa = moneda?.value || panel.dataset.moneda;
      const idioma = document.documentElement.lang;
      const resto = comparador ? filas.filter((_, i) => !comparador.filas.includes(i)) : filas.slice(1);
      const elementos = resto.map(([etiqueta, valor, unidad]) => {
        const fila = document.createElement('div');
        const nombre = document.createElement('dt');
        const importe = document.createElement('dd');
        nombre.textContent = etiqueta;
        importe.textContent = mostrar(valor, unidad, divisa, idioma);
        fila.append(nombre, importe);
        return fila;
      });
      pintarPrincipal(filas, divisa, idioma);
      resultado.replaceChildren(...elementos);
      resultado.hidden = false;
      error.textContent = '';
      if (!medido && typeof window.va === 'function') {
        window.va('event', { name: 'calculo', data: { recurso: location.pathname } });
        medido = true;
      }
      usoReal();
    } catch (e) {
      sinUso();
      resultado.hidden = true;
      veredictoEl.hidden = true;
      if (opciones) opciones.hidden = true;
      error.textContent = e.message || 'Comprueba los datos introducidos.';
    }
  }

  const unidadesEuro = [...panel.querySelectorAll('[data-eur]')];
  if (moneda) moneda.addEventListener('change', () => unidadesEuro.forEach(u => { u.textContent = moneda.value === 'EUR' ? '€' : moneda.value; }));

  const ayudas = [...panel.querySelectorAll('.help')];
  const cerrarAyudas = excepto => ayudas.forEach(a => { if (a !== excepto) a.open = false; });
  ayudas.forEach(a => a.addEventListener('toggle', () => { if (a.open) cerrarAyudas(a); }));
  document.addEventListener('click', e => { if (!e.target.closest('.help')) cerrarAyudas(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarAyudas(); });

  comaDecimal(panel);

  // Org. 10 · la oferta de la app aparece tras el SEGUNDO cálculo propio con resultado (un «change» es un dato confirmado,
  // no cada tecla). El ejemplo inicial no cuenta. Un cálculo con error tampoco.
  const ofertaEl = panel.querySelector('[data-oferta]');
  let calculos = 0;
  if (ofertaEl) panel.addEventListener('change', () => {
    if (resultado.hidden || ++calculos < 2 || !ofertaEl.hidden) return;
    ofertaEl.hidden = false;
    window.va?.('event', { name: 'oferta_vista', data: { recurso: location.pathname } });
  });

  panel.querySelector('fieldset').disabled = false;
  panel.addEventListener('input', actualizar);
}

import { usoReal, sinUso } from './medicion.mjs';
// Org. 10 · Cierre anual mes a mes: 12 filas encadenadas (el saldo inicial de cada mes es el final del anterior).
// Variación sin flujos = (saldo final − saldo inicial) − (entradas externas − retiradas externas). En céntimos exactos.
// No es una rentabilidad porcentual: no pondera fechas ni importes. Todo ocurre en el navegador; nada se envía.

export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

// Importe con coma o punto decimal (hasta 2 decimales), sin separador de miles. Vacío ⇒ null.
export function leerImporte(texto, donde, negativo = false) {
  const t = String(texto ?? '').trim();
  if (!t) return null;
  if (!(negativo ? /^-?\d{1,12}([.,]\d{1,2})?$/ : /^\d{1,12}([.,]\d{1,2})?$/).test(t)) throw new Error('Revisa ' + donde + ': un importe ' + (negativo ? '' : 'positivo ') + 'con coma o punto decimal, hasta 2 decimales y sin separador de miles.');
  return Math.round(Number(t.replace(',', '.')) * 100);
}

// Entrada: saldo inicial de enero y, por mes, {entradas, retiradas, final} como textos. Salida en céntimos.
export function anual(inicial, meses) {
  let saldo = leerImporte(inicial, 'el saldo inicial de enero');
  if (saldo === null) throw new Error('Escribe el saldo de tus cuentas al empezar enero.');
  const filas = [];
  let hueco = null;
  meses.forEach((m, i) => {
    const mes = MESES[i].toLowerCase();
    const ent = leerImporte(m.entradas, 'las entradas de ' + mes), ret = leerImporte(m.retiradas, 'las retiradas de ' + mes);
    const fin = leerImporte(m.final, 'el saldo final de ' + mes);
    if (fin === null) {
      if (ent !== null || ret !== null) throw new Error('Escribe el saldo final de ' + mes + ' para cerrar ese mes.');
      if (hueco === null) hueco = i;
      return;
    }
    if (hueco !== null) throw new Error('Falta el saldo final de ' + MESES[hueco].toLowerCase() + ': cada mes empieza con el saldo final del anterior.');
    const neto = (ent || 0) - (ret || 0), cambio = fin - saldo;
    filas.push({ mes: MESES[i], inicial: saldo, entradas: ent || 0, retiradas: ret || 0, final: fin, cambio, neto, sinFlujos: cambio - neto });
    saldo = fin;
  });
  const suma = k => filas.reduce((s, f) => s + f[k], 0);
  return { filas, total: { entradas: suma('entradas'), retiradas: suma('retiradas'), cambio: suma('cambio'), neto: suma('neto'), sinFlujos: suma('sinFlujos') } };
}

export const euros = c => (c / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });

// ── Interfaz (solo en el navegador) ─────────────────────────────────────────────────────────────────────────────────
function iniciar() {
  const raiz = document.querySelector('#cierre-anual');
  if (!raiz) return;
  const estado = raiz.querySelector('[role="status"]'), totales = raiz.querySelector('[data-totales]');
  let tocado = false;
  function pintar() {
    const filasDom = [...raiz.querySelectorAll('tbody tr')];
    try {
      const r = anual(raiz.querySelector('#ca-inicial').value, filasDom.map(tr => ({
        entradas: tr.querySelector('[data-ent]').value, retiradas: tr.querySelector('[data-ret]').value, final: tr.querySelector('[data-fin]').value })));
      // El mes abierto (el siguiente al último cerrado) ya muestra con qué saldo empieza.
      const siguiente = r.filas.length ? r.filas.at(-1).final : leerImporte(raiz.querySelector('#ca-inicial').value, '');
      filasDom.forEach((tr, i) => {
        const f = r.filas[i];
        tr.querySelector('[data-ini]').textContent = f ? euros(f.inicial) : i === r.filas.length ? euros(siguiente) : '—';
        const v = tr.querySelector('[data-var]');
        v.textContent = f ? euros(f.sinFlujos) : '—';
        v.className = f ? (f.sinFlujos > 0 ? 'pos' : f.sinFlujos < 0 ? 'neg' : '') : '';
      });
      totales.textContent = r.filas.length
        ? r.filas.length + (r.filas.length === 1 ? ' mes cerrado' : ' meses cerrados') + ': el saldo cambió ' + euros(r.total.cambio) + ', entraron o salieron ' + euros(r.total.neto) + ' en neto y la variación sin flujos suma ' + euros(r.total.sinFlujos) + '.'
        : 'Escribe el saldo final del primer mes para empezar.';
      estado.textContent = '';
      // Se ven los meses cerrados y el siguiente; el resto, con «Ver los 12 meses» (o si ya tienen algún dato).
      filasDom.forEach((tr, i) => { tr.hidden = !todos && i > r.filas.length && ![...tr.querySelectorAll('input')].some(x => x.value.trim()); });
      mas.hidden = todos || filasDom.every(tr => !tr.hidden);
      if (tocado && r.filas.length) usoReal();
    } catch (e) {
      sinUso();
      totales.textContent = '';
      estado.textContent = e.message;
    }
  }
  let todos = false;
  const mas = raiz.querySelector('[data-todos]');
  mas.addEventListener('click', () => { todos = true; pintar(); raiz.querySelectorAll('tbody tr')[Math.min(11, raiz.querySelectorAll('tbody tr:not([hidden])').length)]?.querySelector('[data-ent]')?.focus(); });
  raiz.addEventListener('input', () => { tocado = true; pintar(); });
  pintar();
}
if (typeof document !== 'undefined') iniciar();

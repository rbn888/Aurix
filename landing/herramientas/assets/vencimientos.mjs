import { usoReal, sinUso } from './medicion.mjs';
// AUR-035 · Intervención 6 · «¿Cuándo recuperas tu dinero?». Calendario de vencimientos de depósitos a plazo: ordena
// fechas reales, calcula días que faltan desde una fecha de referencia y acumula el principal POR DIVISA (nunca suma
// divisas distintas). Ayuda para pasar de apertura + plazo en meses a una fecha (fin de mes y años bisiestos).
// No calcula intereses, renovaciones, impuestos ni retiradas anticipadas. Todo ocurre en el navegador.

export const DIVISAS = ['EUR', 'USD', 'PEN', 'COP', 'MXN', 'CLP', 'ARS'];
const DIA = 864e5;
const valida = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '') && new Date(f + 'T00:00:00Z').toISOString().slice(0, 10) === f;
const dias = f => Date.parse(f + 'T00:00:00Z') / DIA;
// A12.1 · fecha de resultado sin ambigüedad («5 ene 2027»): el campo nativo la muestra en el formato del navegador (en-US: mm/dd).
export const legible = iso => { const [a, m, d] = String(iso).split('-'); return Number(d) + '\u00a0' + ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][m - 1] + '\u00a0' + a; };

// Apertura + n meses. Si el día no existe en el mes de destino, vence el último día de ese mes (31/01 + 1 mes → 28/02 o
// 29/02 en año bisiesto; 31/03 + 1 mes → 30/04).
export function sumarMeses(fecha, meses) {
  if (!valida(fecha) || !Number.isInteger(meses) || meses < 1 || meses > 600) throw new Error('Indica una fecha de apertura y un plazo de 1 a 600 meses enteros.');
  const [a, m, d] = fecha.split('-').map(Number);
  const total = (m - 1) + meses, ano = a + Math.floor(total / 12), mes = total % 12;
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ano, mes, Math.min(d, ultimo))).toISOString().slice(0, 10);
}

function importe(texto) {
  const t = String(texto ?? '').trim();
  if (!/^\d{1,12}([.,]\d{1,2})?$/.test(t)) return null;
  const n = Math.round(Number(t.replace(',', '.')) * 100);
  return n > 0 ? n : null;
}
export const formato = (centimos, divisa) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: divisa, currencyDisplay: 'code', useGrouping: 'always', minimumFractionDigits: divisa === 'CLP' ? 0 : 2, maximumFractionDigits: divisa === 'CLP' ? 0 : 2 }).format(centimos / 100);

// Entrada: { hoy:'AAAA-MM-DD', filas:[{ nombre, capital, divisa, vence }] }
// Salida: { grupos:[{ divisa, filas:[{ nombre, vence, dias, capital, acumulado, vencido }] , total }] } o Error.
export function calendario({ hoy, filas }) {
  if (!valida(hoy)) throw new Error('Indica una fecha de referencia válida.');
  const usadas = filas.map((f, i) => ({ ...f, i })).filter(f => [f.nombre, f.capital, f.vence].some(v => String(v ?? '').trim()));
  const datos = usadas.map(f => {
    const nombre = String(f.nombre ?? '').trim() || 'Depósito ' + (f.i + 1);
    const capital = importe(f.capital);
    if (capital === null) throw new Error('Revisa el importe de «' + nombre + '»: un número positivo, con coma o punto y hasta 2 decimales, sin separador de miles.');
    if (!DIVISAS.includes(f.divisa)) throw new Error('Elige la divisa de «' + nombre + '».');
    if (!valida(f.vence)) throw new Error('Indica la fecha de vencimiento de «' + nombre + '».');
    return { nombre, capital, divisa: f.divisa, vence: f.vence, dias: dias(f.vence) - dias(hoy) };
  });
  const grupos = [];
  for (const divisa of DIVISAS) {
    const del = datos.filter(d => d.divisa === divisa).sort((a, b) => a.dias - b.dias || a.nombre.localeCompare(b.nombre, 'es'));
    if (!del.length) continue;
    let acumulado = 0;
    grupos.push({ divisa, total: del.reduce((s, d) => s + d.capital, 0), filas: del.map(d => ({ ...d, acumulado: (acumulado += d.capital), vencido: d.dias < 0 })) });
  }
  // Primero la divisa con el vencimiento más próximo.
  return { grupos: grupos.sort((a, b) => a.filas[0].dias - b.filas[0].dias) };
}

export function textoDias(n) {
  if (n < 0) return 'Vencido hace ' + -n + (n === -1 ? ' día' : ' días');
  if (n === 0) return 'Vence hoy';
  return 'Faltan ' + n + (n === 1 ? ' día' : ' días');
}

// ── Interfaz ────────────────────────────────────────────────────────────────────────────────────────────────────────
function iniciar() {
  const raiz = document.querySelector('#vencimientos');
  if (!raiz) return;
  const res = raiz.querySelector('[data-res]'), estado = raiz.querySelector('.salida [role="status"]'), contenedor = raiz.querySelector('[data-filas]');
  const nueva = () => { const f = raiz.querySelector('template[data-fila]').content.firstElementChild.cloneNode(true); f.querySelectorAll('button[hidden]').forEach(b => { b.hidden = false; }); return f; };
  const renumerar = () => contenedor.querySelectorAll('[data-fila-pos]').forEach((f, i) => {
    const n = i + 1;
    [['[data-nombre]', 'Nombre del depósito ' + n], ['[data-capital]', 'Importe del depósito ' + n], ['[data-divisa]', 'Divisa del depósito ' + n], ['[data-vence]', 'Fecha de vencimiento del depósito ' + n], ['[data-quitar]', 'Quitar el depósito ' + n]]
      .forEach(([s, l]) => f.querySelector(s).setAttribute('aria-label', l));
  });
  const leer = () => ({ hoy: raiz.querySelector('#vc-hoy').value, filas: [...contenedor.querySelectorAll('[data-fila-pos]')].map(f => ({
    nombre: f.querySelector('[data-nombre]').value, capital: f.querySelector('[data-capital]').value, divisa: f.querySelector('[data-divisa]').value, vence: f.querySelector('[data-vence]').value })) });
  function hojaVacia() {
    const t = document.createElement('table'); t.className = 'vc-vacia'; const h = t.createTHead().insertRow();
    ['Vence el', 'Depósito', 'Divisa', 'Importe', 'Acumulado'].forEach(x => { const th = document.createElement('th'); th.scope = 'col'; th.textContent = x; h.append(th); });
    const b = t.createTBody(); for (let i = 0; i < 6; i++) { const r = b.insertRow(); for (let j = 0; j < 5; j++) r.insertCell().textContent = ' '; }
    return t;
  }
  let tocado = false;   // sólo cuenta como uso un resultado obtenido tras interactuar, no el pintado inicial
  function pintar() {
    try {
      const { grupos } = calendario(leer());
      res.replaceChildren();
      if (!grupos.length) { sinUso(); estado.textContent = 'Añade un depósito para ver el calendario. Puedes imprimir esta hoja vacía y rellenarla a mano.'; res.append(hojaVacia()); return; }
      for (const g of grupos) {
        const h = document.createElement('h3'); h.textContent = 'En ' + g.divisa + ' · ' + formato(g.total, g.divisa) + ' en total'; res.append(h);
        const t = document.createElement('table'), cab = ['Vence el', 'Cuándo', 'Depósito', 'Importe', 'Disponible acumulado'];
        const r0 = t.createTHead().insertRow(); cab.forEach(x => { const th = document.createElement('th'); th.scope = 'col'; th.textContent = x; r0.append(th); });
        const b = t.createTBody();
        for (const f of g.filas) { const r = b.insertRow(); if (f.vencido) r.className = 'vencido';
          [legible(f.vence), textoDias(f.dias), f.nombre, formato(f.capital, g.divisa), formato(f.acumulado, g.divisa)].forEach((c, i) => { const td = r.insertCell(); td.textContent = c; td.dataset.label = cab[i]; }); }
        const s = document.createElement('div'); s.className = 'scroll'; s.append(t); res.append(s);
      }
      if (grupos.length > 1) { const p = document.createElement('p'); p.className = 'small'; p.textContent = 'Cada divisa se acumula por separado: no se suman importes en monedas distintas.'; res.append(p); }
      estado.textContent = '';
      if (tocado) usoReal();
    } catch (e) { sinUso(); res.replaceChildren(); estado.textContent = e.message; }
  }
  function ayuda() {
    const salida = raiz.querySelector('[data-ayuda-res]');
    try { const f = sumarMeses(raiz.querySelector('#vc-apertura').value, Number(raiz.querySelector('#vc-meses').value)); salida.textContent = 'Vence el ' + legible(f) + '.'; salida.dataset.fecha = f; }
    catch (e) { salida.textContent = e.message; delete salida.dataset.fecha; }
  }
  raiz.addEventListener('input', e => { if (e.target.closest('[data-ayuda]')) ayuda(); else { tocado = true; pintar(); } });
  raiz.addEventListener('change', e => { if (e.target.matches('[data-divisa]')) { tocado = true; pintar(); } });
  raiz.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    tocado = true;
    if (b.matches('[data-anadir]')) { const f = nueva(); contenedor.append(f); renumerar(); f.querySelector('[data-nombre]').focus(); pintar(); }
    else if (b.matches('[data-quitar]')) { b.closest('[data-fila-pos]').remove(); if (!contenedor.querySelector('[data-fila-pos]')) contenedor.append(nueva()); renumerar(); raiz.querySelector('[data-anadir]').focus(); pintar(); }
    else if (b.matches('[data-vaciar]')) { contenedor.replaceChildren(nueva()); renumerar(); pintar(); contenedor.querySelector('[data-nombre]').focus(); }
    else if (b.matches('[data-usar-fecha]')) { const f = raiz.querySelector('[data-ayuda-res]').dataset.fecha; if (!f) return; let fila = [...contenedor.querySelectorAll('[data-fila-pos]')].find(x => !x.querySelector('[data-vence]').value); if (!fila) { fila = nueva(); contenedor.append(fila); renumerar(); } fila.querySelector('[data-vence]').value = f; fila.querySelector('[data-capital]').focus(); pintar(); }
    else if (b.matches('[data-imprimir]')) window.print();
  });
  raiz.querySelectorAll('[data-sin-js]').forEach(n => n.remove());
  raiz.querySelectorAll('button[hidden]').forEach(n => { n.hidden = false; });
  renumerar(); ayuda(); pintar();
}
if (typeof document !== 'undefined') iniciar();

import { usoReal, sinUso } from './medicion.mjs';
import { esIsin } from './brokeres.mjs';
// Org. 10 · «Solapamiento entre fondos y ETF por peso». Compara DOS composiciones completas de la misma fecha: para cada
// identificador común se toma el menor de sus dos pesos y se suman esos mínimos (lo que coincide de cada 100 € de cada
// fondo). Aritmética exacta en diezmilésimas de punto. No normaliza: si una lista no suma 100 % (con la tolerancia del
// propio redondeo de las cifras), se dice y no se compara. Todo ocurre en el navegador; nada se envía.

const ESCALA = 10000;                                  // 1 punto porcentual = 10.000 unidades (hasta 4 decimales)
const ID = /^[A-Z0-9][A-Z0-9._-]{0,31}$/;
const RESIDUALES = /^(OTROS?|OTRAS?|RESTO|OTHERS?|REST|VARIOS|MISC|MISCELLANEOUS|EFECTIVO|CASH|LIQUIDEZ|TOTAL|SUBTOTAL)$/;
const TOPE_REDONDEO = 5000;                            // nunca más de 0,5 puntos de diferencia por redondeo

const fechaValida = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '') && !Number.isNaN(Date.parse(f + 'T00:00:00Z')) && new Date(f + 'T00:00:00Z').toISOString().slice(0, 10) === f;
// A12.1 · fecha de resultado sin ambigüedad («5 ene 2027»): el campo nativo la muestra en el formato del navegador (en-US: mm/dd).
const legible = iso => { const [a, m, d] = String(iso).split('-'); return Number(d) + '\u00a0' + ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][m - 1] + '\u00a0' + a; };
export const pct = n => (n / ESCALA).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + ' %';

// Una línea: «IDENTIFICADOR peso», separados por tabulador, punto y coma o espacios (lo que sale al pegar dos columnas
// de una hoja). El peso admite coma o punto decimal, hasta 4 decimales y el signo % opcional.
function leerLinea(linea) {
  const t = linea.trim().replace(/\s*%$/, '');
  const m = t.match(/^(.*?)[\s;\t]+([+-]?\d+(?:[.,]\d+)?)$/);
  if (!m) return null;
  return { id: m[1].trim().replace(/[;\t]+$/, '').trim(), peso: m[2] };
}

export function leerFondo(texto, nombre) {
  const lineas = String(texto ?? '').split(/\r\n|\n|\r/);
  const pesos = new Map();
  let suma = 0, tolerancia = 0, cabecera = false, vistas = 0;
  lineas.forEach((bruta, i) => {
    if (!bruta.trim()) return;
    const donde = 'Fondo ' + nombre + ', línea ' + (i + 1) + ': ';
    const l = leerLinea(bruta);
    if (!l) {
      // Una primera fila sin número es la cabecera de la hoja (Identificador · Peso): se omite y se dice.
      if (vistas === 0 && !cabecera && !/\d+(?:[.,]\d+)?\s*%?\s*$/.test(bruta.trim())) { cabecera = true; return; }
      throw new Error(donde + 'escribe el identificador y su peso, por ejemplo «IE00B4L5Y983 4,25».');
    }
    vistas++;
    const id = l.id.toUpperCase();
    if (!ID.test(id)) throw new Error(donde + '«' + l.id + '» no es un identificador válido. Usa el ISIN o el símbolo, sin espacios.');
    if (RESIDUALES.test(id)) throw new Error(donde + '«' + l.id + '» agrupa varias posiciones. Pega la lista completa, sin cajones como «Otros» o «Resto».');
    if (/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(id) && !esIsin(id)) throw new Error(donde + id + ' parece un ISIN, pero su dígito de control no cuadra. Revísalo en la ficha del fondo.');
    if (/^[+-]/.test(l.peso) && l.peso[0] === '-') throw new Error(donde + 'el peso de ' + id + ' es negativo. La herramienta solo compara posiciones largas, sin cortos ni apalancamiento.');
    const dec = (l.peso.split(/[.,]/)[1] || '').length;
    if (dec > 4) throw new Error(donde + 'el peso de ' + id + ' admite como máximo 4 decimales.');
    const n = Math.round(Number(l.peso.replace(/^\+/, '').replace(',', '.')) * ESCALA);
    if (!(n > 0)) throw new Error(donde + 'el peso de ' + id + ' debe ser mayor que 0.');
    if (n > 100 * ESCALA) throw new Error(donde + 'el peso de ' + id + ' supera el 100 %.');
    if (pesos.has(id)) throw new Error(donde + id + ' está repetido. Escribe una sola línea por posición.');
    pesos.set(id, n);
    suma += n;
    tolerancia += ESCALA / 2 / 10 ** dec;               // medio punto de la última cifra publicada
  });
  if (!pesos.size) throw new Error('Pega la composición del fondo ' + nombre + '.');
  const margen = Math.min(TOPE_REDONDEO, Math.round(tolerancia));
  const dif = suma - 100 * ESCALA;
  if (dif < -margen) throw new Error('Los pesos del fondo ' + nombre + ' suman ' + pct(suma) + '. Parece una composición parcial: pega la lista completa, hasta el 100 %.');
  if (dif > margen) throw new Error('Los pesos del fondo ' + nombre + ' suman ' + pct(suma) + ', más del 100 %. Revisa si hay filas repetidas o apalancamiento.');
  return { pesos, suma, cabecera, redondeo: dif !== 0 };
}

// Entrada: { a, b, fechaA, fechaB } (textos pegados y fechas AAAA-MM-DD). Salida con cifras en diezmilésimas de punto.
export function comparar({ a, b, fechaA, fechaB }) {
  if (!fechaValida(fechaA) || !fechaValida(fechaB)) throw new Error('Indica la fecha de la composición de cada fondo.');
  if (fechaA !== fechaB) throw new Error('Las composiciones son de fechas distintas (' + legible(fechaA) + ' y ' + legible(fechaB) + '). Usa las de la misma fecha: la cartera de un fondo cambia.');
  const A = leerFondo(a, 'A'), B = leerFondo(b, 'B');
  const isines = m => [...m.keys()].filter(esIsin).length;
  const [ia, ib] = [isines(A.pesos), isines(B.pesos)];
  if ((ia === A.pesos.size && ib === 0) || (ib === B.pesos.size && ia === 0)) throw new Error('Un fondo usa ISIN y el otro símbolos. Usa el mismo tipo de identificador en los dos para que se puedan comparar.');
  const comunes = [];
  for (const [id, pa] of A.pesos) if (B.pesos.has(id)) comunes.push({ id, a: pa, b: B.pesos.get(id), min: Math.min(pa, B.pesos.get(id)) });
  comunes.sort((x, y) => y.min - x.min || x.id.localeCompare(y.id));
  const total = comunes.reduce((s, c) => s + c.min, 0);
  return { total, comunes, posA: A.pesos.size, posB: B.pesos.size, sumaA: A.suma, sumaB: B.suma, cabecera: A.cabecera || B.cabecera, redondeo: A.redondeo || B.redondeo };
}

export function resumen(r) {
  if (!r.comunes.length) return 'Las dos listas no comparten ningún identificador: no hay solapamiento por peso.';
  return 'De cada 100 € de cada fondo, ' + pct(r.total).replace(' %', '') + ' € están en las mismas posiciones (' + r.comunes.length + ' en común de ' + r.posA + ' y ' + r.posB + ').';
}

export function notas(r) {
  const n = [];
  if (r.redondeo) n.push('Los pesos suman ' + pct(r.sumaA) + ' (A) y ' + pct(r.sumaB) + ' (B) por el redondeo de las cifras publicadas. No se reparten ni se ajustan.');
  if (r.cabecera) n.push('Se ha omitido la fila de cabecera.');
  return n;
}

// ── Interfaz (solo en el navegador) ─────────────────────────────────────────────────────────────────────────────────
function iniciar() {
  const raiz = document.querySelector('#solapamiento');
  if (!raiz) return;
  const $ = s => raiz.querySelector(s);
  const salida = $('[data-res]'), estado = $('.salida [role="status"]'), cifra = $('[data-cifra]'), barra = $('[data-barra]'), frase = $('[data-frase]');
  let tocado = false;
  function pintar() {
    try {
      const r = comparar({ a: $('#sol-a').value, b: $('#sol-b').value, fechaA: $('#sol-fa').value, fechaB: $('#sol-fb').value });
      cifra.textContent = pct(r.total);
      barra.style.width = (r.total / ESCALA) + '%';
      frase.textContent = resumen(r);
      const filas = r.comunes.map(c => '<tr><td data-label="Identificador">' + c.id + '</td><td data-label="Peso en A">' + pct(c.a) + '</td><td data-label="Peso en B">' + pct(c.b) + '</td><td data-label="Coincide">' + pct(c.min) + '</td></tr>').join('');
      salida.innerHTML = (r.comunes.length ? '<div class="scroll"><table><thead><tr><th scope="col">Identificador</th><th scope="col">Peso en A</th><th scope="col">Peso en B</th><th scope="col">Coincide</th></tr></thead><tbody>' + filas + '</tbody></table></div>' : '') +
        notas(r).map(t => '<p class="small">' + t + '</p>').join('');
      raiz.querySelector('.sol-dato').hidden = false;
      estado.textContent = '';
      if (tocado) usoReal();
    } catch (e) {
      sinUso();
      raiz.querySelector('.sol-dato').hidden = true;
      salida.replaceChildren();
      estado.textContent = e.message;
    }
  }
  raiz.addEventListener('input', () => { tocado = true; pintar(); });
  raiz.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('[data-ejemplo]')) { ['#sol-a', '#sol-b', '#sol-fa', '#sol-fb'].forEach(s => { $(s).value = $(s).defaultValue; }); tocado = true; pintar(); }
    else if (b.matches('[data-vaciar]')) { $('#sol-a').value = ''; $('#sol-b').value = ''; tocado = true; pintar(); $('#sol-a').focus(); }
  });
  raiz.querySelectorAll('[data-sin-js]').forEach(n => n.remove());
  raiz.querySelectorAll('button[hidden]').forEach(n => { n.hidden = false; });
  pintar();
}
if (typeof document !== 'undefined') iniciar();

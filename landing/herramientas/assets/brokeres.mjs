import { usoReal, sinUso } from './medicion.mjs';
// AUR-032 · Intervención 6 · «Cómo sumar el mismo ETF en dos brókeres». Reúne UNIDADES (no importes) de dos cuentas a
// una fecha de corte común. No convierte divisas, no suma dinero y no elimina duplicados: marca las coincidencias para
// que la persona decida. Todo ocurre en el navegador; nada se envía.

const DEC = 8, ESCALA = 10n ** BigInt(DEC);
const ISIN = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;
const SIMBOLO = /^[A-Z0-9][A-Z0-9._-]{0,23}$/;

// Dígito de control del ISIN (Luhn sobre letras convertidas en números). Distingue un identificador de un símbolo.
export function esIsin(id) {
  if (!ISIN.test(id)) return false;
  const digitos = [...id.slice(0, 11)].map(c => (/[A-Z]/.test(c) ? String(c.charCodeAt(0) - 55) : c)).join('');
  let suma = 0;
  [...digitos].reverse().forEach((d, i) => { let n = Number(d); if (i % 2 === 0) { n *= 2; if (n > 9) n -= 9; } suma += n; });
  return (10 - (suma % 10)) % 10 === Number(id[11]);
}

// Unidades positivas con coma o punto decimal, hasta 8 decimales y sin separador de miles. Devuelve un BigInt escalado.
export function leerUnidades(texto) {
  const t = String(texto ?? '').trim();
  if (!/^\d{1,12}([.,]\d{1,8})?$/.test(t)) return null;
  const [entero, frac = ''] = t.replace(',', '.').split('.');
  const n = BigInt(entero) * ESCALA + BigInt(frac.padEnd(DEC, '0'));
  return n > 0n ? n : null;
}

export function formatoUnidades(n) {
  const entero = (n / ESCALA).toLocaleString('es-ES', { useGrouping: 'always' });
  const frac = String(n % ESCALA).padStart(DEC, '0').replace(/0+$/, '');
  return entero + (frac ? ',' + frac : '');
}

const fechaValida = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '') && !Number.isNaN(Date.parse(f + 'T00:00:00Z')) && new Date(f + 'T00:00:00Z').toISOString().slice(0, 10) === f;
// A12.1 · fecha de resultado sin ambigüedad («5 ene 2027»): el campo nativo la muestra en el formato del navegador (en-US: mm/dd).
const fechaLegible = iso => { const [a, m, d] = String(iso).split('-'); return Number(d) + '\u00a0' + ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][m - 1] + '\u00a0' + a; };

// Entrada: { corte:'AAAA-MM-DD', brokers:[{ nombre:'A', fecha:'AAAA-MM-DD', filas:[[activo, unidades], …] }, …] }
// Salida: { filas:[{ id, tipo:'isin'|'simbolo', porBroker:{A:'12,5', B:'7,75'}, total:'20,25', enVarias:true }] } o Error.
export function reunir({ corte, brokers }) {
  if (!fechaValida(corte)) throw new Error('Indica una fecha de corte válida.');
  const totales = new Map();
  let alguna = false;
  for (const b of brokers) {
    const vistos = new Set();
    const usadas = b.filas.filter(([a, u]) => String(a ?? '').trim() || String(u ?? '').trim());
    if (!usadas.length) continue;
    if (!fechaValida(b.fecha)) throw new Error('Indica la fecha del saldo del bróker ' + b.nombre + '.');
    if (b.fecha !== corte) throw new Error('No se suman saldos de fechas distintas: el del bróker ' + b.nombre + ' es del ' + fechaLegible(b.fecha) + ' y el corte es el ' + fechaLegible(corte) + '. Usa los saldos de la misma fecha.');
    for (const [activo, unidades] of usadas) {
      const id = String(activo ?? '').trim().toUpperCase();
      if (!SIMBOLO.test(id)) throw new Error('Revisa el activo «' + String(activo ?? '').trim() + '» del bróker ' + b.nombre + ': usa el ISIN o el símbolo, sin espacios (hasta 24 caracteres).');
      const n = leerUnidades(unidades);
      if (n === null) throw new Error('Revisa las unidades de ' + id + ' en el bróker ' + b.nombre + ': un número positivo, con coma o punto decimal, hasta 8 decimales y sin separador de miles.');
      if (vistos.has(id)) throw new Error(id + ' aparece dos veces en el bróker ' + b.nombre + '. Escribe un único saldo por activo y cuenta.');
      vistos.add(id);
      const t = totales.get(id) || { total: 0n, porBroker: {} };
      t.total += n; t.porBroker[b.nombre] = formatoUnidades(n);
      totales.set(id, t);
      alguna = true;
    }
  }
  if (!alguna) return { filas: [] };
  return {
    filas: [...totales].map(([id, t]) => ({ id, tipo: esIsin(id) ? 'isin' : 'simbolo', porBroker: t.porBroker, total: formatoUnidades(t.total), enVarias: Object.keys(t.porBroker).length > 1 })),
  };
}

export function notaDe(f) {
  if (!f.enVarias) return 'Solo en una cuenta.';
  return f.tipo === 'isin'
    ? 'En las dos cuentas con el mismo ISIN: revisa que sean dos compras tuyas y no la misma posición contada dos veces.'
    : 'En las dos cuentas con el mismo símbolo: un símbolo puede corresponder a activos distintos según el mercado. Comprueba que el ISIN coincide antes de sumarlas.';
}

// ── Interfaz (solo en el navegador) ─────────────────────────────────────────────────────────────────────────────────
function iniciar() {
  const raiz = document.querySelector('#brokeres');
  if (!raiz) return;
  const res = raiz.querySelector('[data-res]'), estado = raiz.querySelector('.salida [role="status"]');
  const nuevaFila = (activo = '', unidades = '') => {
    const plantilla = raiz.querySelector('template[data-fila]').content.firstElementChild.cloneNode(true);
    plantilla.querySelector('[data-activo]').value = activo;
    plantilla.querySelector('[data-unidades]').value = unidades;
    plantilla.querySelectorAll('button[hidden]').forEach(n => { n.hidden = false; });   // la plantilla los trae ocultos para quien no tiene JS
    return plantilla;
  };
  const renumerar = () => raiz.querySelectorAll('fieldset[data-broker]').forEach(fs => fs.querySelectorAll('[data-fila-pos]').forEach((fila, i) => {
    const n = i + 1, b = fs.dataset.broker;
    fila.querySelector('[data-activo]').setAttribute('aria-label', 'Activo ' + n + ' del bróker ' + b);
    fila.querySelector('[data-unidades]').setAttribute('aria-label', 'Unidades del activo ' + n + ' del bróker ' + b);
    fila.querySelector('[data-quitar]').setAttribute('aria-label', 'Quitar la posición ' + n + ' del bróker ' + b);
  }));
  function leer() {
    return {
      corte: raiz.querySelector('#bk-corte').value,
      brokers: [...raiz.querySelectorAll('fieldset[data-broker]')].map(fs => ({
        nombre: fs.dataset.broker, fecha: fs.querySelector('[data-fecha]').value,
        filas: [...fs.querySelectorAll('[data-fila-pos]')].map(f => [f.querySelector('[data-activo]').value, f.querySelector('[data-unidades]').value]),
      })),
    };
  }
  let tocado = false;   // sólo cuenta como uso un resultado obtenido tras interactuar, no el pintado inicial
  function pintar() {
    try {
      const { filas } = reunir(leer());
      res.replaceChildren();
      if (!filas.length) { sinUso(); estado.textContent = 'Introduce un saldo para empezar.'; res.hidden = true; return; }
      const tabla = document.createElement('table'); const cab = tabla.createTHead().insertRow(); const nombres = [...raiz.querySelectorAll('fieldset[data-broker]')].map(f => f.dataset.broker);
      const etiquetas = ['Activo', ...nombres.map(n => 'Bróker ' + n), 'Unidades totales'];
      etiquetas.forEach(h => { const th = document.createElement('th'); th.scope = 'col'; th.textContent = h; cab.append(th); });
      const cuerpo = tabla.createTBody(), notas = document.createElement('ul'); notas.className = 'bk-notas';
      for (const f of filas) {
        const tr = cuerpo.insertRow();
        [f.id, ...nombres.map(n => f.porBroker[n] || '—'), f.total].forEach((c, i) => { const td = tr.insertCell(); td.textContent = c; td.dataset.label = etiquetas[i]; });
        const li = document.createElement('li'), s = document.createElement('strong'); s.textContent = f.id; li.append(s, ' · ' + notaDe(f)); notas.append(li);
      }
      const envoltura = document.createElement('div'); envoltura.className = 'scroll'; envoltura.append(tabla);
      res.append(envoltura, notas); res.hidden = false; estado.textContent = '';
      if (tocado) usoReal();
    } catch (e) { sinUso(); res.replaceChildren(); res.hidden = true; estado.textContent = e.message; }
  }
  raiz.addEventListener('input', () => { tocado = true; pintar(); });
  raiz.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    tocado = true;
    if (b.matches('[data-anadir]')) { const fs = b.closest('fieldset'); const fila = nuevaFila(); fs.querySelector('[data-filas]').append(fila); renumerar(); fila.querySelector('[data-activo]').focus(); pintar(); }
    else if (b.matches('[data-quitar]')) { const fs = b.closest('fieldset'); b.closest('[data-fila-pos]').remove(); if (!fs.querySelector('[data-fila-pos]')) fs.querySelector('[data-filas]').append(nuevaFila()); renumerar(); fs.querySelector('[data-anadir]').focus(); pintar(); }
    else if (b.matches('[data-vaciar]')) { raiz.querySelectorAll('[data-filas]').forEach(c => c.replaceChildren(nuevaFila())); renumerar(); pintar(); raiz.querySelector('[data-activo]').focus(); }
    else if (b.matches('[data-imprimir]')) window.print();
  });
  raiz.querySelectorAll('[data-sin-js]').forEach(n => n.remove());
  raiz.querySelectorAll('button[hidden]').forEach(n => { n.hidden = false; });
  renumerar();
  pintar();
}
if (typeof document !== 'undefined') iniciar();

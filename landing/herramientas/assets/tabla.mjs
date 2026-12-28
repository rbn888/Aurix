import { usoReal, sinUso } from './medicion.mjs';
// Org. 10 · Motor común de las herramientas con FILAS (posiciones, gastos, suscripciones). El generador escribe el HTML
// inicial con el MISMO cálculo que ejecuta el navegador: calcular(filas, extras, h) recibe textos tal como se escriben y
// devuelve cifras ya formateadas. Una fila vacía no cuenta. Todo ocurre en el navegador; nada se envía.

const NB = ' ';
const f2 = (n, d = 2, min = d) => n.toLocaleString('es-ES', { minimumFractionDigits: min, maximumFractionDigits: d, useGrouping: 'always' });
// Ayudas que recibe cada cálculo (así la función que viaja a la página no depende de nada externo).
export const h = {
  // Número escrito por la persona: coma o punto decimal, sin separador de miles. Vacío ⇒ null.
  num(texto, donde, { min = 0, max = 1e12, dec = 2, negativo = false } = {}) {
    const t = String(texto ?? '').trim().replace(/\s*%$/, '').replace(/^\+/, '');
    if (!t) return null;
    const patron = new RegExp('^' + (negativo ? '-?' : '') + '\\d{1,13}([.,]\\d{1,' + dec + '})?$');
    if (!patron.test(t)) throw new Error('Revisa ' + donde + ': un número' + (negativo ? '' : ' positivo') + ' con coma o punto decimal, hasta ' + dec + ' decimales y sin separador de miles.');
    const n = Number(t.replace(',', '.'));
    if (n < min) throw new Error('Revisa ' + donde + ': no puede ser menor que ' + f2(min, 2, 0) + '.');
    if (n > max) throw new Error('Revisa ' + donde + ': no puede ser mayor que ' + f2(max, 2, 0) + '.');
    return n;
  },
  dinero: n => f2(Math.round(n * 100) / 100 + 0) + NB + '€',
  dineroSigno: n => (Math.round(n * 100) > 0 ? '+' : Math.round(n * 100) < 0 ? '−' : '') + f2(Math.abs(Math.round(n * 100) / 100)) + NB + '€',
  pct: (n, d = 2) => f2(n + 0, d) + NB + '%',
  pp: n => (Math.round(n * 100) > 0 ? '+' : Math.round(n * 100) < 0 ? '−' : '') + f2(Math.abs(n)) + NB + 'p. p.',
  entero: n => f2(n, 0, 0),
  cifra: (n, d = 2) => f2(n, d, 0),
  // A12.1 · fecha de resultado sin ambigüedad («5 ene 2027»): el campo nativo usa el formato del navegador (en-US: mm/dd).
  fecha: iso => { const [a, m, d] = String(iso).split('-'); return Number(d) + '\u00a0' + ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][m - 1] + '\u00a0' + a; },
  // Reparto en céntimos que conserva el total exacto (mayores restos).
  centimos(partes, total) {
    const cent = Math.round(total * 100), suma = partes.reduce((s, x) => s + x, 0);
    if (!(suma > 0)) return partes.map(() => 0);
    const brutos = partes.map(x => x / suma * cent), base = brutos.map(Math.floor);
    let resto = cent - base.reduce((s, x) => s + x, 0);
    brutos.map((x, i) => [x - base[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (resto > 0) { base[i]++; resto--; } });
    return base.map(x => x / 100);
  },
};

// Resultado ⇒ HTML (texto ya escapado). Lo usan el generador y el navegador.
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function resultadoHtml(r) {
  const datos = (r.datos || []).map(([e, v]) => '<div><dt>' + esc(e) + '</dt><dd>' + esc(v) + '</dd></div>').join('');
  const tabla = r.tabla ? '<div class="scroll"><table><thead><tr>' + r.tabla.cab.map(c => '<th scope="col">' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
    r.tabla.filas.map(f => '<tr' + (f.clase ? ' class="' + esc(f.clase) + '"' : '') + '>' + (f.celdas || f).map((c, i) => '<td data-label="' + esc(r.tabla.cab[i]) + '">' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' : '';
  const extra = r.tabla2 ? '<h3 class="tb-h3">' + esc(r.tabla2.titulo) + '</h3>' + resultadoHtml({ tabla: r.tabla2 }) : '';
  return (datos ? '<dl>' + datos + '</dl>' : '') + tabla + extra + (r.notas || []).map(n => '<p class="small">' + esc(n) + '</p>').join('');
}
export function veredictoHtml(r) {
  return '<span class="v-pre">' + esc(r.pre) + '</span><strong class="v-titulo">' + esc(r.titulo) + '</strong><span class="v-detalle">' + esc(r.detalle || '') + '</span>';
}

// Calendario .ics (RFC 5545) con eventos de día completo el día 1 del mes. Cada evento empieza en la próxima vez que
// llega su mes desde «hoy» y se repite (YEARLY o MONTHLY). Se genera en el navegador; no se envía a ningún sitio.
export function ics(eventos, hoy = new Date()) {
  const dos = n => String(n).padStart(2, '0');
  const dia = (a, m) => a + dos(m + 1) + '01';
  const sello = hoy.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const texto = t => String(t).replace(/[\\;,]/g, c => '\\' + c).replace(/\r?\n/g, '\\n');
  // Plegado a 75 octetos sin partir un carácter UTF-8.
  const plegar = l => { const out = []; let cur = '', n = 0; for (const ch of l) { const b = new TextEncoder().encode(ch).length; if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; } cur += ch; n += b; } out.push(cur); return out.join('\r\n '); };
  const lineas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Aurix//Herramientas//ES', 'CALSCALE:GREGORIAN'];
  eventos.forEach((e, i) => {
    const a = hoy.getFullYear() + (e.mes < hoy.getMonth() || (e.mes === hoy.getMonth() && hoy.getDate() > 1) ? 1 : 0);
    lineas.push('BEGIN:VEVENT', 'UID:' + sello + '-' + i + '@aurixsystem.io', 'DTSTAMP:' + sello, 'DTSTART;VALUE=DATE:' + dia(a, e.mes),
      'DTEND;VALUE=DATE:' + a + dos(e.mes + 1) + '02', 'RRULE:FREQ=' + e.cada, 'SUMMARY:' + texto(e.titulo), 'TRANSP:TRANSPARENT', 'END:VEVENT');
  });
  lineas.push('END:VCALENDAR');
  return lineas.map(plegar).join('\r\n') + '\r\n';
}

// ── Interfaz (solo en el navegador) ─────────────────────────────────────────────────────────────────────────────────
export function activarTabla(cfg, calcular) {
  const raiz = document.querySelector('#tabla');
  if (!raiz) return;
  const cuerpo = raiz.querySelector('[data-filas]'), plantilla = raiz.querySelector('template[data-fila]');
  const res = raiz.querySelector('[data-res]'), ver = raiz.querySelector('[data-veredicto]'), estado = raiz.querySelector('.salida [role="status"]');
  const anadir = raiz.querySelector('[data-anadir]');
  let tocado = false, ultimo = null;
  const filasDom = () => [...cuerpo.querySelectorAll('[data-fila-pos]')];
  function renumerar() {
    filasDom().forEach((fila, i) => fila.querySelectorAll('[data-k]').forEach(c => {
      const col = cfg.columnas.find(x => x.k === c.dataset.k);
      c.setAttribute('aria-label', col.nombre + ' · ' + cfg.fila + ' ' + (i + 1));
    }));
    anadir.hidden = filasDom().length >= cfg.max;
    filasDom().forEach(f => { f.querySelector('[data-quitar]').hidden = filasDom().length <= 1; });
  }
  function leer() {
    const filas = filasDom().map(f => Object.fromEntries(cfg.columnas.map(c => [c.k, f.querySelector('[data-k="' + c.k + '"]').value])))
      // Una fila sin nada escrito no cuenta (los desplegables siempre tienen valor, así que no deciden).
      .filter(f => cfg.columnas.some(c => c.tipo !== 'sel' && String(f[c.k]).trim()));
    const extras = Object.fromEntries((cfg.extras || []).map(e => [e.k, raiz.querySelector('#tb-' + e.k).value]));
    return [filas, extras];
  }
  function pintar() {
    try {
      const r = calcular(...leer(), h);
      ultimo = r;
      ver.innerHTML = veredictoHtml(r); ver.hidden = false;
      res.innerHTML = resultadoHtml(r); res.hidden = false;
      estado.textContent = '';
      if (tocado) usoReal();
    } catch (e) {
      sinUso(); ultimo = null; ver.hidden = true; res.hidden = true;
      estado.textContent = e.message || 'Comprueba los datos.';
    }
  }
  raiz.addEventListener('input', () => { tocado = true; pintar(); });
  raiz.addEventListener('change', () => { tocado = true; pintar(); });
  raiz.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('[data-anadir]')) {
      const fila = plantilla.content.firstElementChild.cloneNode(true);
      cuerpo.append(fila); renumerar(); fila.querySelector('[data-k]').focus(); tocado = true; pintar();
    } else if (b.matches('[data-quitar]')) {
      const fila = b.closest('[data-fila-pos]'), siguiente = fila.nextElementSibling || fila.previousElementSibling;
      fila.remove(); renumerar(); (siguiente?.querySelector('[data-k]') || anadir).focus(); tocado = true; pintar();
    } else if (b.matches('[data-ics]')) {
      if (!ultimo?.calendario) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([ics(ultimo.calendario)], { type: 'text/calendar;charset=utf-8' }));
      a.download = cfg.calendario; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } else if (b.matches('[data-ejemplo]')) {
      cuerpo.innerHTML = inicial;
      (cfg.extras || []).forEach(x => { const c = raiz.querySelector('#tb-' + x.k); c.value = c.tagName === 'SELECT' ? [...c.options].find(o => o.defaultSelected)?.value ?? c.value : c.defaultValue; });
      renumerar(); tocado = true; pintar();
    }
  });
  const inicial = cuerpo.innerHTML;
  raiz.querySelectorAll('[data-sin-js]').forEach(n => n.remove());
  raiz.querySelectorAll('button[hidden]:not([data-quitar])').forEach(n => { n.hidden = false; });
  renumerar();
  pintar();   // el navegador puede haber restaurado valores escritos antes (atrás/recargar): el resultado debe ser el suyo
}

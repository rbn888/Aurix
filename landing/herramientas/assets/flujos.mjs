import { h, resultadoHtml, veredictoHtml } from './tabla.mjs';
import { usoReal, sinUso } from './medicion.mjs';
// 01-01-2027 · Rentabilidad con aportaciones y retiradas. Lo usan el generador (HTML inicial) y el navegador, con el
// mismo código. Nada se guarda ni se envía: ni en la URL, ni en el almacenamiento del navegador, ni en la medición
// (que solo abre la ruta del recurso, sin cifras).

// Tasa anual r > −1 que anula Σ F_i / (1 + r)^((fecha_i − fecha_0) / 365), como TIR.NO.PER de Excel.
// flujos: [[«AAAA-MM-DD», importe]], aportaciones y saldo inicial en negativo; retiradas y saldo final en positivo.
// Política del primer lanzamiento (contrato de Dirección, 01-01): solo secuencias netas de negativos seguidos de
// positivos, que tienen una sola solución; con otra forma, un estado explícito y nunca un 0 % por error.
export function tasaFechada(flujos) {
  const dia = iso => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
    if (!m) return null;
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t / 864e5 : null;
  };
  const porDia = new Map();
  for (const [iso, v] of flujos) {
    const d = dia(iso);
    if (d === null) return { estado: 'fecha' };
    // En céntimos: dos importes del mismo día que se anulan no dejan un resto de coma flotante.
    porDia.set(d, (porDia.get(d) || 0) + Math.round(v * 100));
  }
  const a = [...porDia].filter(([, c]) => c !== 0).sort((x, y) => x[0] - y[0]).map(([d, c]) => [d, c / 100]);
  if (a.length < 2 || a[0][1] >= 0 || a[a.length - 1][1] <= 0) return { estado: 'sin_base' };
  for (let i = 1; i < a.length; i++) if (a[i - 1][1] > 0 && a[i][1] < 0) return { estado: 'ambiguo' };
  const dias = a[a.length - 1][0] - a[0][0];
  if (dias < 365) return { estado: 'corto', dias };
  const t = a.map(([d]) => (d - a[0][0]) / 365), v = a.map(([, x]) => x);
  // Valor actual normalizado: mismo signo que el real, sin desbordar con exponentes grandes.
  const signo = r => {
    const L = Math.log1p(r), e = t.map(ti => -ti * L), k = Math.max(...e);
    let s = 0, n = 0;
    for (let i = 0; i < v.length; i++) { const w = Math.exp(e[i] - k); s += v[i] * w; n += Math.abs(v[i]) * w; }
    return { s, rel: n > 0 ? Math.abs(s) / n : Infinity };
  };
  let lo = -0.999999, hi = 1000;
  if (signo(lo).s < 0) return { estado: 'fuera', lado: 'abajo', dias };
  if (signo(hi).s > 0) return { estado: 'fuera', lado: 'arriba', dias };
  let m = 0;
  for (let i = 0; i < 200 && hi - lo > 0; i++) {
    m = (lo + hi) / 2;
    if (m === lo || m === hi) break;
    if (signo(m).s > 0) lo = m; else hi = m;
  }
  const { rel } = signo(m);
  if (!Number.isFinite(m) || !(rel < 1e-9)) return { estado: 'fuera', dias };
  return { estado: 'ok', r: m, dias, desde: a[0][0], hasta: a[a.length - 1][0] };
}

// Importe escrito o pegado (español o inglés). Vacío ⇒ null. Un solo separador seguido de tres cifras («1.000»,
// «1,000») es ambiguo y se rechaza con un mensaje en lugar de adivinarlo.
export function leerImporte(texto, donde) {
  const t = String(texto ?? '').replace(/[\s  ]/g, '').replace(/€/g, '').replace(/EUR$/i, '').replace(/^\+/, '');
  if (!t) return null;
  const mal = m => { throw new Error('Revisa ' + donde + ': ' + m); };
  if (/^[−-]/.test(t)) mal('escribe el importe sin signo; elige «Retirada» si el dinero salió.');
  let n = null;
  if (/^\d+$/.test(t)) n = Number(t);
  else if (/^\d{1,3}[.,]\d{3}$/.test(t)) mal('en «' + t + '» no se sabe si el punto o la coma separa miles o decimales. Escríbelo sin separador de miles (1000) o con dos decimales (1000,00).');
  else if (/^\d+[.,]\d{1,2}$/.test(t)) n = Number(t.replace(',', '.'));
  else if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t) || /^\d{1,3}(\.\d{3}){2,}$/.test(t)) n = Number(t.replace(/\./g, '').replace(',', '.'));
  else if (/^\d{1,3}(,\d{3})+\.\d{1,2}$/.test(t) || /^\d{1,3}(,\d{3}){2,}$/.test(t)) n = Number(t.replace(/,/g, ''));
  else mal('escribe solo cifras, por ejemplo 1000 o 1000,50 (hasta dos decimales).');
  if (!(n <= 1e12)) mal('el máximo es 1.000.000.000.000.');
  return n;
}

// ── Interfaz (solo en el navegador) ─────────────────────────────────────────────────────────────────────────────────
// Como activarTabla (tabla.mjs), con vaciar, imprimir y el error asociado a su campo (aria-invalid + aria-describedby).
export function activarFlujos(cfg, calcular) {
  const raiz = document.querySelector('#tabla');
  if (!raiz) return;
  const cuerpo = raiz.querySelector('[data-filas]'), plantilla = raiz.querySelector('template[data-fila]');
  const res = raiz.querySelector('[data-res]'), ver = raiz.querySelector('[data-veredicto]'), estado = raiz.querySelector('.salida [role="status"]');
  const anadir = raiz.querySelector('[data-anadir]');
  estado.id = 'tb-error';
  let tocado = false, vaciado = false;
  const caja = raiz.querySelector('.salida .res');   // en móvil .salida es display:contents: el alto se guarda aquí
  const filasDom = () => [...cuerpo.querySelectorAll('[data-fila-pos]')];
  function renumerar() {
    filasDom().forEach((fila, i) => {
      fila.querySelectorAll('[data-k]').forEach(c => c.setAttribute('aria-label', cfg.columnas.find(x => x.k === c.dataset.k).nombre + ' · ' + cfg.fila + ' ' + (i + 1)));
      const q = fila.querySelector('[data-quitar]');
      q.setAttribute('aria-label', 'Quitar ' + cfg.fila.toLowerCase() + ' ' + (i + 1)); q.hidden = false;   // también en las filas añadidas
    });
    anadir.hidden = filasDom().length >= cfg.max;
  }
  function leer() {
    const filas = filasDom().map(f => Object.fromEntries(cfg.columnas.map(c => [c.k, f.querySelector('[data-k="' + c.k + '"]').value])));
    const extras = Object.fromEntries((cfg.extras || []).map(e => [e.k, raiz.querySelector('#tb-' + e.k).value]));
    return [filas, extras];
  }
  function marcar(e) {
    raiz.querySelectorAll('[aria-invalid]').forEach(c => { c.removeAttribute('aria-invalid'); c.removeAttribute('aria-describedby'); });
    const c = !e ? null : e.extra ? raiz.querySelector('#tb-' + e.extra) : e.fila !== undefined ? filasDom()[e.fila]?.querySelector('[data-k="' + e.k + '"]') : null;
    if (c) { c.setAttribute('aria-invalid', 'true'); c.setAttribute('aria-describedby', 'tb-error'); }
  }
  function pintar() {
    try {
      const r = calcular(...leer(), h);
      ver.innerHTML = veredictoHtml(r); ver.hidden = false;
      res.innerHTML = resultadoHtml(r); res.hidden = false;
      estado.textContent = ''; marcar(null); caja.style.minHeight = ''; vaciado = false;
      if (tocado && r.medible) usoReal(); else sinUso();
    } catch (e) {
      // Sin salto (revisión 01-01): el bloque conserva su alto mientras se corrige un dato.
      const alto = ver.hidden ? 0 : caja.getBoundingClientRect().bottom - ver.getBoundingClientRect().top;
      sinUso(); ver.hidden = true; res.hidden = true;
      if (alto) caja.style.minHeight = alto - parseFloat(getComputedStyle(caja).marginTop) + 'px';   // el margen de .res sigue ahí
      // Tras «Vaciar», una invitación a escribir; el error, solo cuando la persona ya ha escrito algo.
      estado.textContent = vaciado ? 'Escribe tus fechas y valores para ver tu resultado.' : e.message || 'Comprueba los datos.';
      marcar(vaciado ? null : e);
    }
  }
  raiz.addEventListener('input', () => { tocado = true; vaciado = false; pintar(); });
  raiz.addEventListener('change', () => { tocado = true; vaciado = false; pintar(); });
  raiz.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('[data-anadir]')) {
      if (filasDom().length >= cfg.max) return;
      const fila = plantilla.content.firstElementChild.cloneNode(true);
      cuerpo.append(fila); renumerar(); fila.querySelector('[data-k]').focus(); tocado = true; pintar();
    } else if (b.matches('[data-quitar]')) {
      const fila = b.closest('[data-fila-pos]');
      if (!fila) return;
      const siguiente = fila.nextElementSibling || fila.previousElementSibling;
      fila.remove(); renumerar(); (siguiente?.querySelector('[data-quitar]') || anadir).focus(); tocado = true; pintar();
    } else if (b.matches('[data-vaciar]')) {
      cuerpo.innerHTML = '';
      (cfg.extras || []).forEach(x => { raiz.querySelector('#tb-' + x.k).value = ''; });
      renumerar(); raiz.querySelector('#tb-' + cfg.extras[0].k).focus(); tocado = true; vaciado = true; caja.style.minHeight = ''; pintar();
    } else if (b.matches('[data-ejemplo]')) {
      cuerpo.innerHTML = inicial;
      (cfg.extras || []).forEach(x => { const c = raiz.querySelector('#tb-' + x.k); c.value = c.defaultValue; });
      renumerar(); tocado = true; pintar();
    } else if (b.matches('[data-imprimir]')) {
      window.print();
    }
  });
  const inicial = cuerpo.innerHTML;
  raiz.querySelectorAll('[data-sin-js]').forEach(n => n.remove());
  raiz.querySelectorAll('button[hidden]:not([data-quitar])').forEach(n => { n.hidden = false; });
  renumerar();
  pintar();   // el navegador puede haber restaurado valores escritos antes (atrás/recargar): el resultado debe ser el suyo
}

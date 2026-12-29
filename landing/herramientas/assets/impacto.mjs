// A14 · «¿Qué pasaría si esta empresa subiera o bajara?» bajo el resultado de la exposición indirecta.
// No pide los datos otra vez: usa los campos del formulario de arriba SOLO cuando su resultado es válido (las
// validaciones de cartera, pesos, fecha y moneda son las de la calculadora, no se repiten aquí). Solo añade el cambio.
// Nada sale de la página: ni URL, ni almacenamiento, ni analítica con importes.
import { mostrar } from './calculo.mjs';

export const MIN = -100, MAX = 1000;

// Cambio escrito por la persona: signo opcional (+, - o −), coma o punto decimal, hasta 2 decimales, «%» opcional.
// Sin separadores de miles: «1.000» no se reinterpreta como mil.
export function leerCambio(texto) {
  const s = String(texto ?? '').trim().replace(/^[−–]/, '-').replace(/\s+/g, '');
  if (!s) throw new Error('Escribe cuánto sube o baja la empresa, en %. Por ejemplo, -15 o 5,5.');
  const m = /^([+-]?)(\d+(?:[.,](\d+))?|[.,](\d+))%?$/.exec(s);
  if (!m) throw new Error('Escribe solo un número con su signo, como -15 o 5,5, sin separadores de miles.');
  if ((m[3] || m[4] || '').length > 2) throw new Error('El cambio admite como máximo 2 decimales.');
  const r = Number(m[1] + m[2].replace(',', '.'));
  if (!Number.isFinite(r)) throw new Error('Revisa el cambio.');
  if (r < MIN) throw new Error('Una empresa no puede bajar más del 100 %.');
  if (r > MAX) throw new Error('El cambio no puede ser mayor que 1.000 %.');
  return r === 0 ? 0 : r;
}

// Misma exposición que la calculadora (directa + fondo × peso ÷ 100) y el cambio r aplicado SOLO a esa parte.
// Se multiplica antes de dividir (A × peso × r ÷ 10.000) para no arrastrar decimales binarios; se redondea al mostrar.
export function escenario(total, directa, a, pa, b, pb, r) {
  const v = [total, directa, a, pa, b, pb, r];
  if (!v.every(Number.isFinite) || total <= 0) throw new Error('Corrige los datos de la calculadora para ver la simulación.');
  // «+ 0» convierte −0 en 0: un cero nunca lleva signo, ni en pantalla ni en el valor.
  const partes = { directa: directa * r / 100 + 0, a: a * pa * r / 1e4 + 0, b: b * pb * r / 1e4 + 0 };
  const exposicion = directa + a * pa / 100 + b * pb / 100;
  const impacto = partes.directa + partes.a + partes.b + 0;
  return { r, exposicion, partes, impacto, variacion: 100 * impacto / total, final: total + impacto };
}

// Con signo en texto y en cifra. Lo que se muestra como cero no lleva signo (nunca «−0,00»).
// El «%» va pegado a su cifra con un espacio duro, para que una línea estrecha no los separe.
export function firmado(valor, unidad, moneda = 'EUR', idioma = 'es') {
  const cifra = mostrar(Math.abs(valor), unidad, moneda, idioma).replace(/ %$/, '\u00a0%');
  if (cifra === mostrar(0, unidad, moneda, idioma).replace(/ %$/, '\u00a0%')) return cifra;
  return (valor < 0 ? '−' : '+') + cifra;
}

const pct = r => firmado(r, 'pct2').replace(',00\u00a0%', '\u00a0%');

export function filas(e, moneda = 'EUR', idioma = 'es') {
  const d = v => firmado(v, 'dinero', moneda, idioma);
  return [
    ['Por tu posición directa', d(e.partes.directa)],
    ['A través del fondo A', d(e.partes.a)],
    ['A través del fondo B', d(e.partes.b)],
    ['Variación de tu cartera', d(e.impacto)],
    ['Variación de tu cartera (%)', firmado(e.variacion, 'pct2', moneda, idioma)],
    ['Valor final de tu cartera', mostrar(e.final, 'dinero', moneda, idioma)],
  ];
}

export function frase(e, moneda = 'EUR', idioma = 'es') {
  const cambio = 'Si la empresa ' + (e.r < 0 ? 'bajara un ' + pct(-e.r).replace(/^\+/, '') : e.r > 0 ? 'subiera un ' + pct(e.r).replace(/^\+/, '') : 'no cambiara');
  const importe = mostrar(Math.abs(e.impacto), 'dinero', moneda, idioma);
  const final = mostrar(e.final, 'dinero', moneda, idioma);
  if (importe === mostrar(0, 'dinero', moneda, idioma)) return cambio + ', tu cartera no cambiaría: seguiría en ' + final + '.';
  return cambio + ', tu cartera ' + (e.impacto < 0 ? 'bajaría ' : 'subiría ') + importe + ' (' + firmado(e.variacion, 'pct2', moneda, idioma) + ') y quedaría en ' + final + '.';
}

// HTML del resultado (mismo marcado en el generador y en el navegador).
export const filasHtml = (e, moneda, idioma) => filas(e, moneda, idioma).map(([n, v]) => '<div><dt>' + n + '</dt><dd>' + v + '</dd></div>').join('');

if (typeof document !== 'undefined') {
  const caja = document.querySelector('#impacto');
  const panel = document.querySelector('#calculadora');
  if (caja && panel) {
    const campo = caja.querySelector('#imp-r');
    const botones = [...caja.querySelectorAll('[data-r]')];
    const res = caja.querySelector('[data-imp-res]');
    const lista = res.querySelector('dl');
    const texto = res.querySelector('[data-imp-frase]');
    const error = caja.querySelector('[data-imp-error]');
    const aviso = caja.querySelector('[data-imp-aviso]');
    const valor = i => Number(panel.querySelector('#v' + i).value);
    // El formulario de arriba ya decidió: si su resultado no se ve, sus datos no valen y aquí no se calcula nada.
    const formularioValido = () => !panel.querySelector('.res dl').hidden && !panel.querySelector('.res [role="status"]').textContent;

    function retirar(msg) {
      res.hidden = true;
      lista.replaceChildren();
      texto.textContent = '';
      error.textContent = msg;
      botones.forEach(b => b.setAttribute('aria-pressed', 'false'));
    }

    function pintar(anunciar) {
      if (!formularioValido()) return retirar('Corrige los datos de la calculadora de arriba para ver la simulación.');
      let r;
      try { r = leerCambio(campo.value); } catch (e) { return retirar(e.message); }
      const moneda = panel.querySelector('#moneda')?.value || panel.dataset.moneda;
      const idioma = document.documentElement.lang;
      let e;
      try { e = escenario(valor(0), valor(1), valor(2), valor(3), valor(4), valor(5), r); } catch (x) { return retirar(x.message); }
      lista.innerHTML = filasHtml(e, moneda, idioma);
      texto.textContent = frase(e, moneda, idioma);
      error.textContent = '';
      res.hidden = false;
      botones.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.r) === r)));
      if (anunciar) { aviso.textContent = ''; setTimeout(() => { aviso.textContent = texto.textContent; }, 50); }
    }

    botones.forEach(b => b.addEventListener('click', () => { campo.value = b.dataset.r; pintar(true); }));
    campo.addEventListener('input', () => { aviso.textContent = ''; pintar(false); });
    campo.addEventListener('change', () => pintar(true));
    caja.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); pintar(true); });
    // En «document» (burbujeo): la calculadora de arriba ya ha validado y pintado su resultado cuando llega aquí.
    const cambioArriba = ev => { if (ev.target.closest('#calculadora')) { aviso.textContent = ''; pintar(false); } };
    document.addEventListener('input', cambioArriba);
    document.addEventListener('change', cambioArriba);
    caja.hidden = false;
    pintar(false);
  }
}

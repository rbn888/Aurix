import {mostrar} from './calculo.mjs';

export function activar(calcular) {
  const panel = document.querySelector('#calculadora');
  const campos = [...panel.querySelectorAll('[data-campo]')];
  const moneda = panel.querySelector('#moneda');
  const resultado = panel.querySelector('dl');
  const error = panel.querySelector('[role="status"]');
  let medido = false;

  function actualizar() {
    try {
      const invalido = campos.find(campo => !campo.validity.valid);
      if (invalido) throw new Error('Revisa «' + invalido.labels[0].textContent + '». ' + invalido.validationMessage);
      const filas = calcular(...campos.map(campo => Number(campo.value)));
      const elementos = filas.map(([etiqueta, valor, unidad]) => {
        const fila = document.createElement('div');
        const nombre = document.createElement('dt');
        const importe = document.createElement('dd');
        nombre.textContent = etiqueta;
        importe.textContent = mostrar(valor, unidad, moneda?.value || panel.dataset.moneda, document.documentElement.lang);
        fila.append(nombre, importe);
        return fila;
      });
      resultado.replaceChildren(...elementos);
      resultado.hidden = false;
      error.textContent = '';
      if (!medido && typeof window.va === 'function') {
        window.va('event', { name: 'calculo', data: { recurso: location.pathname } });
        medido = true;
      }
    } catch (e) {
      resultado.hidden = true;
      error.textContent = e.message || 'Comprueba los datos introducidos.';
    }
  }

  panel.querySelector('fieldset').disabled = false;
  panel.addEventListener('input', actualizar);
}

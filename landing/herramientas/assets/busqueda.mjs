const buscador = document.getElementById('busqueda');
const secciones = [...document.querySelectorAll('[data-listado]')];
const normalizar = texto => texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');
const indice = secciones.map(seccion => [seccion, [...seccion.querySelectorAll('li')].map(li => [li, normalizar(li.textContent + ' ' + (li.dataset.terminos || ''))])]);
document.querySelector('.find').removeAttribute('data-espera');
const entradas = [...document.querySelectorAll('[data-sin-busqueda]')];
buscador.addEventListener('input', () => {
  const palabras = normalizar(buscador.value).trim().split(/\s+/).filter(Boolean);
  entradas.forEach(n => { n.hidden = palabras.length > 0; });
  let total = 0;
  for (const [seccion, entradas] of indice) {
    let visibles = 0;
    for (const [li, texto] of entradas) {
      li.hidden = !palabras.every(palabra => texto.includes(palabra));
      if (!li.hidden) visibles++;
    }
    seccion.hidden = visibles === 0;
    total += visibles;
  }
  document.getElementById('coincidencias').textContent = palabras.length
    ? total === 0 ? 'Sin coincidencias. Prueba con otro término.' : total + (total === 1 ? ' recurso encontrado' : ' recursos encontrados')
    : '';
});

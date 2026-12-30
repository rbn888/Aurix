// Buscador de los índices del catálogo. Trabaja sobre las tarjetas ya pintadas en el HTML (sin JavaScript se ve el
// catálogo entero) y no envía nada: ni lo buscado ni el país salen del navegador.
// A22 · cada palabra debe aparecer (entera, como comienzo de palabra o con la misma raíz); las palabras vacías de una pregunta («cuánto»,
// «mi», «para») no cuentan; el título pesa más que la descripción; filtro de país explícito; lo buscado se conserva al
// volver atrás guardándolo en el historial de esta pestaña, nunca en la dirección.
const buscador = document.getElementById('busqueda');
const filtroPais = document.getElementById('busqueda-pais');
const quitar = document.getElementById('busqueda-quitar');
const contador = document.getElementById('coincidencias');
const VACIAS = new Set('que cual cuanto cuanta cuantos cuantas como donde mi mis tu tus su sus un una unos unas el la los las lo en de del y o con a al para por se si es son me hay tengo tener quiero puedo debo necesito hacer hago saber'.split(' '));
const normalizar = texto => texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').replace(/4\s*[x×]\s*1\.?000/g, '4x1000');
const palabrasDe = texto => normalizar(texto).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const titulo = li => [...li.querySelector('a').childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ');
const indice = [...document.querySelectorAll('[data-listado]')].map(seccion => ({
  seccion, lista: seccion.querySelector('ul'),
  items: [...seccion.querySelectorAll('li')].map((li, orden) => ({ li, orden, pais: li.dataset.pais || '', titulo: palabrasDe(titulo(li)), resto: palabrasDe(li.textContent + ' ' + (li.dataset.terminos || '')) })),
}));
const entradas = [...document.querySelectorAll('[data-sin-busqueda]')];
document.querySelector('.find').removeAttribute('data-espera');

// 0 = no coincide. Palabra entera en el título > comienzo de palabra en el título > en la descripción.
export function puntos(item, palabras) {
  let total = 0;
  for (const p of palabras) {
    const enTitulo = item.titulo.includes(p) ? 12 : item.titulo.some(t => t.startsWith(p)) ? 8 : 0;
    // Misma raíz sin la terminación verbal o de plural («ahorrar» y «ahorro», «dividendos» y «dividendo»): coincidencia
    // débil. Solo se recorta una terminación: «hipoteca» no se reduce y no encuentra «hipotético».
    const corta = p.replace(/(ando|iendo|ar|er|ir|es|s)$/, ''), raiz = corta !== p && corta.length >= 4 ? corta : null;
    // Y dentro de una palabra («reinvertir»), como hacía el buscador anterior: no se pierde ningún resultado de antes.
    const todas = item.titulo.concat(item.resto);
    const enResto = item.resto.includes(p) ? 6 : item.resto.some(t => t.startsWith(p)) ? 3 : (raiz && todas.some(t => t.startsWith(raiz))) || (p.length >= 4 && todas.some(t => t.includes(p))) ? 1 : 0;
    if (!enTitulo && !enResto) return 0;
    total += Math.max(enTitulo, enResto);
  }
  return total;
}

function aplicar() {
  const todas = palabrasDe(buscador.value), utiles = todas.filter(p => !VACIAS.has(p)), palabras = utiles.length ? utiles : todas;
  const pais = filtroPais?.value || '';
  const activo = palabras.length > 0 || !!pais;
  entradas.forEach(n => { n.hidden = activo; });
  let total = 0;
  for (const { seccion, lista, items } of indice) {
    const puntuados = items.map(it => ({ it, p: (pais && it.pais && it.pais !== pais) ? 0 : palabras.length ? puntos(it, palabras) : 1 }));
    // Con palabras, lo más pertinente primero; sin ellas, el orden alfabético del HTML.
    const orden = palabras.length ? [...puntuados].sort((a, b) => b.p - a.p || a.it.orden - b.it.orden) : puntuados;
    lista.append(...orden.map(({ it }) => it.li));
    let visibles = 0;
    for (const { it, p } of puntuados) { it.li.hidden = p === 0; if (p) visibles++; }
    seccion.hidden = visibles === 0;
    total += visibles;
  }
  const donde = pais ? ' en ' + filtroPais.selectedOptions[0].textContent + ' y para todos los países' : '';
  contador.textContent = activo
    ? total === 0 ? 'Sin coincidencias' + donde + '. Prueba con otro término' + (pais ? ' o quita el filtro de país.' : '.') : total + (total === 1 ? ' recurso encontrado' : ' recursos encontrados') + donde
    : '';
  quitar.hidden = !activo;
  try { history.replaceState({ ...(history.state || {}), busqueda: { texto: buscador.value, pais } }, ''); } catch {}
}

buscador.addEventListener('input', aplicar);
filtroPais?.addEventListener('change', aplicar);
quitar.addEventListener('click', () => { buscador.value = ''; if (filtroPais) filtroPais.value = ''; aplicar(); buscador.focus(); });
// Al volver atrás: lo que había (el navegador puede restaurar el campo; si no, el historial de la pestaña).
const previo = history.state?.busqueda;
if (previo && !buscador.value) buscador.value = previo.texto || '';
if (previo && filtroPais && !filtroPais.value && [...filtroPais.options].some(o => o.value === previo.pais)) filtroPais.value = previo.pais || '';
if (buscador.value || filtroPais?.value) aplicar();
addEventListener('pageshow', e => { if (e.persisted) aplicar(); });

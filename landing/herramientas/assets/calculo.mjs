export function cuota(capital, mensual, meses) {
  return mensual === 0 ? capital / meses : capital * mensual / -Math.expm1(-meses * Math.log1p(mensual));
}

export function futuro(inicial, aporteMensual, anual, meses) {
  const mensual = Math.expm1(Math.log1p(anual) / 12);
  const exponente = meses * Math.log1p(mensual);
  return inicial * Math.exp(exponente) + aporteMensual * (mensual === 0 ? meses : Math.expm1(exponente) / mensual);
}

export function mostrar(valor, unidad, moneda = 'EUR', idioma = 'es') {
  if (!Number.isFinite(valor)) throw new Error('Revisa los importes y el plazo.');
  if (['dinero','dinero-minimo','precio-unitario'].includes(unidad)) {
    // Los motores de navegador usan versiones diferentes de los datos regionales del COP.
    const decimales = moneda === 'CLP' ? 0 : 2;
    const opciones = {style:'currency', currency:moneda, currencyDisplay:'code', useGrouping:'always',
      minimumFractionDigits:decimales, maximumFractionDigits:decimales};
    if (unidad === 'precio-unitario') opciones.maximumFractionDigits = 6;
    const formato = new Intl.NumberFormat(idioma, opciones);
    if (unidad === 'dinero-minimo') {
      const factor = 10 ** formato.resolvedOptions().maximumFractionDigits;
      const enUnidades = valor * factor;
      const entero = Math.round(enUnidades);
      // Una diferencia de una posición binaria puede proceder de la propia operación.
      const exacto = Math.abs(enUnidades - entero) <= Number.EPSILON * Math.abs(enUnidades);
      return formato.format((exacto ? entero : Math.ceil(enUnidades)) / factor);
    }
    return formato.format(valor);
  }
  // Pesos de una cartera con dos decimales fijos (61,90 %, 60,00 %).
  if (unidad === 'pct2') return new Intl.NumberFormat(idioma, {minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always'}).format(valor) + ' %';
  if (unidad === 'log10-porcentaje') {
    const exponente = Math.floor(valor);
    const mantisa = Number((10 ** (valor - exponente)).toPrecision(4));
    const formato = new Intl.NumberFormat(idioma, {maximumFractionDigits:3});
    return formato.format(mantisa === 10 ? 1 : mantisa) + ' × 10^' + (mantisa === 10 ? exponente + 1 : exponente) + ' %';
  }
  return new Intl.NumberFormat(idioma, {maximumFractionDigits: 2, useGrouping: 'always'}).format(valor) + (unidad ? ' ' + unidad : '');
}

// Veredicto de un comparador: reordena filas YA calculadas, no añade ninguna cifra nueva.
// d = {filas:[índices], nombres:[...], mejor:'menor'|'mayor', complemento?, sufijo?}
export function veredicto(filas, d, moneda = 'EUR', idioma = 'es') {
  const valores = d.filas.map(i => filas[i][1]);
  if (valores.some(v => !Number.isFinite(v))) return null;
  const unidad = filas[d.filas[0]][2];
  const coste = d.mejor === 'menor';
  const orden = valores.map((_, i) => i).sort((a, b) => coste ? valores[a] - valores[b] : valores[b] - valores[a]);
  const [gana, sigue] = orden;
  const dif = Math.abs(valores[sigue] - valores[gana]);
  const empate = mostrar(valores[gana], unidad, moneda, idioma) === mostrar(valores[sigue], unidad, moneda, idioma);
  if (empate) return {ganador: -1, titulo: 'Salen prácticamente igual', detalle: 'Con estos datos no hay una diferencia que se note. Prueba a cambiar los supuestos.', etiqueta: ''};
  const cantidad = mostrar(dif, unidad, moneda, idioma) + (d.complemento || '') + (d.sufijo || '');
  const rival = valores.length > 2 ? 'la siguiente (' + d.nombres[sigue] + ')' : d.nombres[sigue];
  const frente = /^el /.test(rival) ? 'al ' + rival.slice(3) : 'a ' + rival;
  const nombre = d.nombres[gana];
  return {
    ganador: gana,
    // Describe el resultado con estos datos; no es una recomendación.
    pre: coste ? 'Con estos datos, menor coste' : 'Con estos datos, mayor resultado',
    titulo: nombre.charAt(0).toUpperCase() + nombre.slice(1),
    detalle: coste ? 'Ahorras ' + cantidad + ' frente ' + frente + '.' : 'Obtienes ' + cantidad + ' más que con ' + rival + '.',
    etiqueta: coste ? 'Menor coste' : 'Mayor resultado'
  };
}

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
    const opciones = {style:'currency', currency:moneda, currencyDisplay:'code',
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
  if (unidad === 'log10-porcentaje') {
    const exponente = Math.floor(valor);
    const mantisa = Number((10 ** (valor - exponente)).toPrecision(4));
    const formato = new Intl.NumberFormat(idioma, {maximumFractionDigits:3});
    return formato.format(mantisa === 10 ? 1 : mantisa) + ' × 10^' + (mantisa === 10 ? exponente + 1 : exponente) + ' %';
  }
  return new Intl.NumberFormat(idioma, {maximumFractionDigits: 2}).format(valor) + (unidad ? ' ' + unidad : '');
}

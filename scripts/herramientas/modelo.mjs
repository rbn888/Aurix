export const dinero = (nombre, ejemplo, min = 0) => [nombre, ejemplo, min, 1e12, 0.01];
export const tasa = (nombre, ejemplo, min = 0, max = 100) => [nombre, ejemplo, min, max, 0.01];
export const plazo = (nombre, ejemplo, max = 100) => [nombre, ejemplo, 1, max, 1];

export const fuentes = {
  patrimonio: ['Finanzas para Todos · Mi valor neto','https://www.finanzasparatodos.es/herramientas/mi-valor-neto'],
  ahorro: ['Investor.gov · Interés compuesto','https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator'],
  costes: ['Investor.gov · Efecto de los costes de inversión','https://www.investor.gov/sites/default/files/ib_fees_expenses.pdf'],
  hipoteca: ['Banco de España · Cuota hipotecaria','https://clientebancario.bde.es/pcb/es/menu-horizontal/productosservici/financiacion/hipotecas/guia-textual/primerospasoscon/Cuota_hipotecaria.html'],
  amortizar: ['Banco de España · Simulador de amortización anticipada','https://clientebancario.bde.es/pcb/es/menu-horizontal/podemosayudarte/simuladores/simulador_amortizacion_anticipada_prestamo.html'],
  tae: ['Banco de España · TAE de un préstamo','https://clientebancario.bde.es/pcb/es/menu-horizontal/podemosayudarte/simuladores/calculo_tae_prestamo_personal.html'],
  presupuesto: ['Finanzas para Todos · Mis herramientas','https://www.finanzasparatodos.es/herramientas']
};

// Las páginas y los ejemplos comparten la misma definición. El generador escribe HTML estático.
export function herramienta(ids, slug, titulo, grupo, resumen, metodo, fuente, campos, calcular) {
  return {ids, slug, titulo, grupo, resumen, metodo, fuente, campos, calcular};
}

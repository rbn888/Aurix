# Revisiones independientes · 01-01

## Financiera (aurix-financial-reviewer), sobre la calculadora y la UF
- **R1 FAIL.** Seis hallazgos de texto o signo:
  - una nota decía «valor al acabar es 0» sin serlo;
  - «-0,00 %» con guion ASCII;
  - un cambio de 0 € se anunciaba como pérdida;
  - una pérdida casi total aparecía como error de datos;
  - el periodo mostrado no era el medido;
  - el mensaje de la coma ambigua.
  - Ninguno alteraba la tasa. El valor de la UF coincide con el SII.
- **R2 FAIL.** La nota del periodo era falsa con valor final 0 y con el primer día compensado.
- **R3 FAIL.** La nota omitía que es en neto.
- **R4 PASS.** La nota es cierta en todos los escenarios. Riesgo leve de legibilidad, sin efecto en la cifra.

## Segunda revisión desde cero (técnica y editorial): 15 puntos
- **Corregidos en 4d6557e4:**
  - salto al pasar por un error;
  - impresión ilegible;
  - aria-live de todo el bloque;
  - la comparación afirmaba cuándo se ganó el dinero;
  - jerga;
  - foco de las fechas en WebKit;
  - «Vaciar» marcaba error;
  - prueba de hreflang condicional;
  - manifiesto sin el catálogo;
  - README desfasado;
  - oportunidades sin columnas numéricas ni las 12 URL.
- **Decisión de Rubén:** autor con nombre (hoy «Equipo Aurix», como todo el sitio).
- **Decisión de Marketing:** enlazar las 13 comparativas, hoy aisladas.
- **Ingeniería:** `seo-resources.js` viaja con la app, subiendo `?v=` en login.html.
- **Aceptados como patrón común:**
  - campos editables sin JavaScript;
  - «Restaurar» sin deshacer;
  - la CAGR cambia su siguiente cálculo, por encargo expreso.

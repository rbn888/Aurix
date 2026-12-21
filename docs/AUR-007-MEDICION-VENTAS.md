# AUR-007 · Medición de ventas reales

21-12-2026. Reglas ejecutables en `scripts/mkt/sales-metrics.mjs`, el mismo criterio en SQL en `db/aur007_sales_report_readonly.sql` y los casos fijados en `docs/AURIX-AUR007-SALES-harness.js` (13/13).

## 1. Diccionario de pasos (una fuente por paso)
| Paso | Fuente | Qué prueba | Qué NO prueba | Cobertura desde |
|---|---|---|---|---|
| Registro iniciado | `auth.users.created_at` | se pidió el código | que se confirmara | siempre |
| Registro confirmado | `auth.users.email_confirmed_at` | se verificó el correo | uso posterior | siempre |
| Primera posición | `portfolio_snapshots` (primera captura con activos) | hubo cartera ±15 min | cuántos activos | 17-08-2026 |
| Importación abierta / completada / errores | `funnel_events` `import_open`, `import_done`, `import_err_*` | uso de la importación | — | al desplegar AUR-002 |
| Primer análisis visto | `funnel_events` `first_intel_shown` | se mostró la lectura | que se leyera | v882 |
| Paywall visto | `funnel_events` `paywall_open` | se abrió la pantalla de planes | — | al desplegar AUR-002 |
| Plan elegido | `funnel_events` `plan_month` / `plan_year` | clic en un plan | que se pagara | al desplegar AUR-002 |
| Cliente Stripe creado | `billing_customers` | se creó el cliente | **que se abriera Checkout** | M.04 |
| Redirección a Checkout | `funnel_events` `checkout_redirect` | la app envió a Stripe | **que la página cargara** | al desplegar AUR-007 |
| Sesión de Checkout creada / completada / caducada | **Stripe API** (`/v1/checkout/sessions`, adaptador AUR-011) | estado real de cada sesión | — | según retención de Stripe |
| Prueba iniciada | `subscriptions.trial_start` | la prueba empezó en Stripe | que vaya a pagar | M.04 |
| Cobro confirmado | `billing_payments`: livemode, plan premium, importe > 0 y `payment_intent_id` | cargo real del procesador | — | desde `billing_payments_1.sql` |
| Reembolso / disputa | `billing_refunds` / `billing_disputes` | devolución o disputa | — | ídem |

«Abandono de Checkout» solo existe con definición explícita: **sesión caducada (o abierta más de 24 h) sin ninguna sesión completada de la misma persona en los 7 días siguientes.** Sin el dato de Stripe, el estado es **desconocido**.

## 2. Fórmulas (numerador / denominador)
| Tasa | Numerador | Denominador |
|---|---|---|
| Confirmación | registros confirmados | registros iniciados |
| Activación (propuesta) | primera posición **y** primer análisis visto en ≤ 7 días | registros confirmados de cohortes con ≥ 7 días |
| Paso a Checkout | personas con `checkout_redirect` | personas con `paywall_open` |
| Finalización de Checkout | personas con sesión completada | personas con sesión creada (Stripe) |
| Prueba → pago | primeros pagadores cuya prueba terminó | personas cuya prueba ya terminó + 3 días de margen de cobro |
| Ingresos | bruto, reembolsado y neto **por moneda** | — |

- **Zona horaria:** las consultas de base devuelven UTC; las cohortes semanales se calculan en Europe/Madrid (Founder).
- **Exclusiones:** fundador y QA fuera de todas las fuentes; cortesía (`comp`) se muestra aparte y nunca es venta.
- **Datos históricos incompletos:** los eventos nuevos solo existen desde su despliegue; antes se muestran como «sin medición», nunca como cero.

## 3. Reconciliación de los 4 casos históricos (consulta de solo lectura, 21-12)
- 4 personas registradas desde octubre llegaron a **crear cliente en Stripe**. **2 de ellas son cuentas de cortesía** (ya tienen Premium gratis); las otras 2 son personas comerciales.
- Ninguna de las 4 inició una prueba ni tiene un cobro.
- **No se puede reconstruir desde la base** si llegaron a ver la página de Stripe ni si sus sesiones caducaron: eso solo está en Stripe. Pendiente: leerlo con el adaptador de solo lectura (AUR-011), que necesita una clave restringida.
- La cuenta de prueba de Marketing (creada el 20-12 y marcada como QA el 20-12) **no estaba** en el recuento del 19-12. Hoy queda excluida en todas las fuentes, y no se han cambiado sus permisos.
- Corrección del informe anterior: «4 de 4 abandonaron por la tarjeta» era una lectura demasiado fuerte. Lo comprobado es que 4 crearon cliente y ninguna completó; 2 de ellas no tenían por qué pagar.

## 4. Ventas a 21-12 (solo lectura, producción)
`clientes_stripe_creados` 6 · `pruebas_iniciadas` 0 · `primeros_pagadores` 0 · `pendientes_conciliacion` 0 · `facturas_importe_cero` 0 · `facturas_modo_prueba` 0 · sin ingresos brutos.

**Pendiente de conciliación:** hay 1 suscripción Premium activa en `subscriptions` sin ninguna factura en `billing_payments`. Probablemente es la compra del fundador del 01-10, anterior a la tabla de cobros. Con estas reglas **no cuenta como venta** («activa sin evidencia del procesador»). Conciliarla requiere mirarla en Stripe.

## 5. Cambio de código de este bloque
- `app.js`: evento `checkout_redirect` justo antes de salir a Stripe, en la lista cerrada de `funnel_events`. Es de mejor esfuerzo: la app espera 300 ms para que el envío salga.
- **Sin migraciones ni cambios en el webhook:** las sesiones se leen de Stripe en lugar de guardarse.

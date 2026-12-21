# AUR-007 · Medición de ventas reales

21-12-2026 · **versión 2 (AUR-013)**. Reglas ejecutables en `scripts/mkt/sales-metrics.mjs` y el mismo criterio en SQL en `db/aur007_sales_report_readonly.sql`. **Las dos se ejecutan en PostgreSQL real sobre cobros escritos por la función real del webhook y dan las mismas filas** (`scripts/mkt/pg/aur013-sales-pg-test.mjs`, 19/19). Casos fijados en `docs/AURIX-AUR007-SALES-harness.js` (13/13).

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
| Cobro confirmado | `billing_payments` (solo `invoice.paid` firmado): livemode, plan premium, importe > 0 y `payment_intent_id` | cargo real del procesador | — | desde `billing_payments_1.sql` |
| Reembolso / disputa | `billing_refunds` / `billing_disputes` | devolución o disputa | — | ídem |

«Abandono de Checkout» solo existe con definición explícita: **sesión caducada (o abierta más de 24 h) sin ninguna sesión completada de la misma persona en los 7 días siguientes.** Sin el dato de Stripe, el estado es **desconocido**.

## 2. Fórmulas (numerador / denominador)
| Tasa | Numerador | Denominador |
|---|---|---|
| Confirmación | registros confirmados | registros iniciados |
| Activación | primera posición **y** primer análisis visto en ≤ 168 h | altas confirmadas con 168 h ya cumplidas |
| Retorno día N (1/7/30) | volvió exactamente el día local N | altas con el día N ya cerrado y posteriores al inicio de la medición |
| Volvió en los primeros N días | algún día local entre el 1 y el N | ídem |
| Personas que pagan | personas con cobro confirmado | personas comerciales con cliente en Stripe |
| Paso a Checkout | personas con `checkout_redirect` | personas con `paywall_open` |
| Finalización de Checkout | personas con sesión completada | personas con sesión creada (Stripe) |
| Prueba → pago | pruebas con cobro confirmado entre su inicio y su fin + 3 días | pruebas cuyo fin + 3 días ya pasó |
| Ingresos | bruto, reembolsado y neto **por moneda** | — |

- **Zona horaria:** semanas y días en hora local de Madrid en AUR-002 y Crecimiento; los importes y fechas de cobro, en UTC. El marcador `app_return` de la app usa ya el día de Madrid.
- **Universo comercial v1 (el mismo bloque SQL en AUR-002, AUR-007 y Crecimiento; lo comprueba un harness):** fundador y QA fuera de **todas** las fuentes (cobros, reembolsos, disputas, suscripciones); cortesía (`comp`) aparte, nunca en totales ni ventas.
- **Personas ≠ suscripciones:** una persona puede tener dos suscripciones (cancela y vuelve). Se publican las dos cifras.
- **Tipo de cobro:** primer cobro de la persona; renovación **solo** si es `subscription_cycle` de una suscripción con cobro previo; `subscription_update` = cambio de plan; cualquier otro = «otro, revisar».
- **Datos históricos incompletos:** los eventos nuevos solo existen desde su despliegue; antes se muestran como «sin medición», nunca como cero.

## 3. Reconciliación de los 4 casos históricos (consulta de solo lectura, 21-12)
- 4 personas registradas desde octubre llegaron a **crear cliente en Stripe**. **2 de ellas son cuentas de cortesía** (ya tienen Premium gratis); las otras 2 son personas comerciales.
- Ninguna de las 4 inició una prueba ni tiene un cobro.
- **No se puede reconstruir desde la base** si llegaron a ver la página de Stripe ni si sus sesiones caducaron: eso solo está en Stripe. Pendiente: leerlo con el adaptador de solo lectura (AUR-011), que necesita una clave restringida.
- La cuenta de prueba de Marketing (creada el 20-12 y marcada como QA el 20-12) **no estaba** en el recuento del 19-12. Hoy queda excluida en todas las fuentes, y no se han cambiado sus permisos.
- Corrección del informe anterior: «4 de 4 abandonaron por la tarjeta» era una lectura demasiado fuerte. Lo comprobado es que 4 crearon cliente y **ninguna tiene prueba ni cobro registrados**. Crear cliente no es abrir Checkout ni abandonarlo. 2 de ellas no tenían por qué pagar.

## 4. Ventas a 21-12 (solo lectura, producción, con la consulta v1)
`clientes_stripe_creados` 6 · `pruebas_iniciadas` 0 · `primeros_pagadores` 0 · `pendientes_conciliacion` 0 · `facturas_importe_cero` 0 · `facturas_modo_prueba` 0 · sin ingresos brutos.

**Corrección (AUR-013).** El «0 pendientes» de la v1 solo miraba las facturas existentes. Una suscripción Premium activa **sin ninguna factura** no aparecía en ese recuento. La v2 añade la **conciliación inversa** desde `subscriptions` con seis categorías: interna · cortesía · en prueba · con evidencia · histórica sin evidencia (creada antes de que `billing_payments` registrara) · comercial pendiente. La suscripción activa sin factura del 21-12 **queda sin clasificar** hasta ejecutar la v2 en producción. **No se atribuye a nadie por conjetura**: la frase anterior que la asignaba al fundador era una suposición y se retira. Ejecutar la v2 es solo lectura; se hará con el OK de Rubén.

## 4b. Contrato de escritura de `billing_payments` (qué demuestra una fila)
- **Quién escribe:** solo `api/billing/webhook.mjs` → `aurix_billing_record_payment_event()` (`security definer`, solo `service_role`). La RLS niega a `anon` y `authenticated`.
- **Éxito del cobro:** una fila nace **solo** de `invoice.paid`, un evento con firma verificada. `invoice.payment_failed` y cualquier otro tipo quedan en `billing_events` como `ignored_type`, sin fila. Lo demuestra la prueba E1.
- **Importe cobrado:** `invoice.amount_paid`. Un pago con crédito de saldo o un cupón del 100 % da 0, y 0 no es cobro (V6).
- **Vínculo con la suscripción:** `invoice.subscription` o, en la forma basil, `parent.subscription_details.subscription`.
- **Restricciones:** clave `(provider, invoice_id)`, `amount_paid_cents >= 0`, moneda ISO de 3 letras. Un segundo evento de la misma factura **solo rellena huecos** y nunca cambia un importe (E2). Los reembolsos guardan el máximo acumulado, aunque lleguen en desorden (E3). Las disputas guardan el último estado.
- **Sin payment intent con importe > 0:** la fila se guarda, pero el evento queda **sin aplicar** (`missing_link`) y Stripe reintenta (E4). Mientras tanto cuenta como «pendiente de conciliación».

## 5. Cambio de código de este bloque
- `app.js`: evento `checkout_redirect` justo antes de salir a Stripe, en la lista cerrada de `funnel_events`. Es de mejor esfuerzo: la app espera 300 ms para que el envío salga.
- **Sin migraciones ni cambios en el webhook:** las sesiones se leen de Stripe en lugar de guardarse.

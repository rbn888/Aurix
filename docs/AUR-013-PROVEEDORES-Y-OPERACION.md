# AUR-013 · Proveedores, accesos y operación

Revisado el 21-12-2026. No es asesoramiento legal: recoge lo que dicen ese día las páginas oficiales. No se ha activado, retirado ni contratado nada.

## 1. Qué usa Aurix hoy (leído del código)
| Uso | Proveedor | Dónde | Tipo de acceso |
|---|---|---|---|
| Acciones, ETF, fondos, índices, metales y divisas: precio actual | Yahoo Finance (`query1.finance.yahoo.com`) | `api/prices.js`, `api/prices/snapshot.js` | **endpoint no oficial**, sin contrato |
| Ídem: histórico | Yahoo Finance | `api/prices/history-yahoo.js` | ídem |
| Acciones: vía alternativa | Twelve Data | `api/prices.js` (≤ 25 créditos por petición) | clave de API; plan sin confirmar |
| Cripto: precio actual e histórico | CoinGecko | `api/prices.js`, `api/prices/history.js` | API; plan sin confirmar |
| Iconos de cripto | CoinGecko (`assets.coingecko.com`, enlace directo) | `app.js` | enlazado desde su CDN |
| API y portada | Vercel Hobby | — | gratuito |

## 2. Derechos para mostrar cotizaciones a terceros (fuentes oficiales, 21-12)
| | Uso comercial / mostrar a clientes | Mercados | Retraso | Histórico | Atribución | Almacenamiento | Coste |
|---|---|---|---|---|---|---|---|
| **Yahoo** (no oficial) | **No**: los términos §2(d) prohíben recoger datos por medios automáticos sin permiso y reutilizarlos con fines comerciales — https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html | — | — | — | — | — | sin plan contratable para esto |
| **Twelve Data Basic** | **No** («not licensed for commercial use») — https://twelvedata.com/pricing | — | — | — | — | — | 0 $ |
| **Twelve Data Venture** | **Sí**, incluido mostrar los datos a clientes; **fuera de EE. UU. exige aprobación adicional** para uso comercial; redistribuir requiere otro acuerdo — https://twelvedata.com/pricing-business | EE. UU. y UE en tiempo real; Australia con retraso | tiempo real (EE. UU./UE) | no consta en la página | no consta | no consta | 149 $/mes (124 $/mes en pago anual) |
| **CoinGecko Demo** | No figura entre los planes comerciales — https://www.coingecko.com/en/api/pricing | cripto | caché de 1–5 min | — | **obligatoria** | refrescar la caché al menos cada 24 h (términos 6.1.1) | 0 $ · 10 000 créditos/mes |
| **CoinGecko Basic** | **Sí** («Commercial license»); prohibido revender o redistribuir el acceso | cripto | caché de 1–5 min | — | **obligatoria** (ver nota) | ídem | 35 $/mes (29 $/mes en pago anual) · 100 000 créditos/mes |
| **Vercel Pro** | Hobby: «personal or non-commercial use» (condiciones §4, https://vercel.com/legal/terms; la página de precios no lo dice) | — | — | — | — | — | 20 $/mes por asiento de desarrollador — https://vercel.com/pricing |

**Nota sobre CoinGecko:** los términos de la API (4.3) piden «Powered by CoinGecko» y la página de precios dice «Data provided by CoinGecko», con enlace a coingecko.com/en/api. Hay que elegir uno con el proveedor; ninguno aparece hoy en Aurix.

**Lectura:** el mayor riesgo es Yahoo. Cubre casi todo lo que no es cripto y no hay plan que lo autorice. Twelve Data Venture cubriría acciones de EE. UU. y de la UE, pero la UE necesita aprobación expresa para uso comercial. Los fondos de inversión, los metales y las divisas no constan en la página y hay que preguntarlos. **Antes de pagar nada hay que tener por escrito, a través del fundador, qué cubre el plan** para fondos UCITS europeos, metales y divisas.

## 3. Alternativa transitoria con coste de proveedor cero (solo evaluada, no implementada)
**Precios introducidos por la persona, con fecha y origen.** Así se usaría:
- Cada precio lleva **fecha** («precio del 20-12-2026») y **origen** («lo has puesto tú»). Nunca se presenta como precio de mercado actual.
- Un precio con más de N días se marca como **antiguo**. El patrimonio se muestra «a precios de [fecha]», no «ahora».
- Las cifras derivadas (rentabilidad de 24 h, gráfico intradía, alertas) **no se calculan** con precios manuales: se muestra «sin datos de mercado», nunca 0.
- La importación ya trae el precio de compra. Puede rellenar el «último precio conocido» con su fecha, con el mismo rótulo.

**Coste:** cero en proveedores, pero alto en producto. Se pierden el gráfico de 24 h, Market y buena parte de Intelligence. El motor de gráficos está congelado y depende de los snapshots con precio de mercado. **No se activa ni se retira ninguna fuente sin la aprobación de Rubén.**

## 4. Origen antiguo de GitHub
- `https://rbn888.github.io/aurix-app-site/` → **301** a `https://app.aurixsystem.io/` (comprobado el 21-12). `rbn888.github.io/` y `/Aurix/` → 404.
- El código ya no acepta ese origen (M.06). La variable `ALLOWED_ORIGINS` de Vercel manda sobre el código y no se ha podido leer.
- **Dependencia encontrada: ninguna en el código.** Un navegador que entra por el 301 acaba en `app.aurixsystem.io` y envía ese origen. **No se retira todavía.** Antes conviene mirar en los registros de Vercel si alguna petición de los últimos días llegó con `Origin: https://rbn888.github.io`; si no hay ninguna, se cambia una línea de entorno.

## 5. Accesos de lectura (preparados, sin secretos en el paquete)
- **Stripe:** Panel → Desarrolladores → Claves de API → **Crear clave restringida**. Solo «Checkout Sessions: Read», todo lo demás «None». Se guarda en el `.env.local` de Founder como `STRIPE_READ_KEY=rk_live_…`. Founder **rechaza** una `sk_` y nunca la envía al navegador.
- **Search Console:** en Google Cloud, crear una cuenta de servicio sin roles de proyecto y descargar su JSON a una carpeta fuera de los repositorios. En Search Console → Configuración → Usuarios y permisos → añadir el correo de la cuenta de servicio con permiso **Restringido**. Después, `GSC_SERVICE_ACCOUNT_FILE=<ruta>` y `GSC_SITE_URL=sc-domain:aurixsystem.io`.
- Comprobación sin coste: con la pantalla Crecimiento abierta, cada fuente pasa de «sin configurar» a «disponible».

## 6. Recordatorio de fin de prueba: configuración frente a envío
- **Configuración (comprobada el 20-12 en el panel de Stripe):** recordatorio 7 días antes del fin de la prueba, activo. Los enlaces del correo llevan a `https://www.aurixsystem.io/`.
- **Envío (NO comprobado):** ninguna cuenta ha llegado aún a 7 días del fin de una prueba. Para verlo sin esperar ni cobrar hace falta un **reloj de prueba de Stripe en modo TEST** (Test Clocks) con un cliente de prueba y su correo. Queda pendiente de un acceso de TEST.

## 7. Checkout medido aparte
No medido. Exige una sesión autenticada y crear una sesión de Checkout real en Stripe, y en producción eso sería un cambio. Se medirá en TEST, junto al recordatorio, con el registro de red: del clic en «Empezar mis 30 días gratis» a la página de Stripe utilizable.

## 8. Privacidad de la atribución (decisión legal de Rubén)
El alta guarda junto a la cuenta canal, herramienta, campaña y botón. No usa cookies ni almacenamiento en el dispositivo, y tampoco guarda IP, correo ni URL completa. `privacy.html` explica el código de afiliado, pero **no esta atribución**. El hueco ya existía desde la v1 de herramientas. No requiere consentimiento de cookies (no se guarda nada en el dispositivo), pero sí informar. Texto propuesto, para revisar:

> **Cómo llegaste a Aurix.** Al crear tu cuenta guardamos, junto a ella, de dónde venías: la página o herramienta de Aurix desde la que entraste, el botón que pulsaste y, si el enlace la llevaba, la campaña (por ejemplo, «x · préstamos»). No guardamos tu dirección IP, ni cookies, ni la dirección completa de la página. Lo usamos solo en recuentos agregados para saber qué contenidos ayudan a la gente a empezar.

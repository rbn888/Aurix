# AUR-012 · Proveedores y operación

Revisado el 21-12-2026. Ninguna de estas páginas es asesoramiento legal: es lo que dicen los textos oficiales leídos ese día. Nada se ha cambiado en ninguna cuenta.

## A. Legal y de condiciones (decide Rubén, idealmente con un asesor)

| Proveedor | Qué dice el texto oficial | Situación de Aurix | Acción propuesta |
|---|---|---|---|
| **Vercel** (API) | Condiciones §4: el plan Hobby es para «personal or non-commercial use». No define «comercial». — https://vercel.com/legal/terms · https://vercel.com/docs/plans/hobby | Hobby con suscripciones cobradas. | Pasar a Pro con la **primera suscripción real** (decisión ya tomada por Rubén). Coste: el precio de Pro vigente ese día. |
| **Yahoo Finance** (precios, endpoint no oficial) | Términos §2(d): prohíben recoger datos por medios automáticos sin permiso previo y reutilizar el servicio o sus datos con fines comerciales. — https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html | Aurix lo usa en una app de pago. | **Riesgo alto.** Sustituir por un proveedor con licencia comercial antes de escalar captación. |
| **Twelve Data** | Precios: «Basic is not licensed for commercial use»; Términos §2.3(l). Para mostrar datos a usuarios hace falta un plan de empresa (Venture desde 149 $/mes, 124 $/mes anual). — https://twelvedata.com/pricing · https://twelvedata.com/terms | Si se usa la clave gratuita en producción, no está licenciada. | Confirmar qué plan tiene la clave. Si es Basic: decidir entre plan de pago o sustituir. |
| **CoinGecko** | El plan Demo no figura entre los de uso comercial y exige atribución «Powered by CoinGecko» visible (Términos API 4.3); datos en caché refrescados al menos cada 24 h (6.1.1). — https://www.coingecko.com/en/api/pricing · https://www.coingecko.com/en/api_terms | Demo en app de pago, sin la atribución visible. | Plan Basic (comercial) o retirarlo. Mientras tanto, añadir la atribución es lo mínimo. |
| **Privacidad (RGPD)** | `privacy.html` promete supresión y portabilidad. | No hay borrado de cuenta en la app y la exportación está desactivada desde la v584. | Atender por correo al canal oficial del Aviso legal, con un procedimiento escrito (sección B.3). |

## B. Técnico y operativo

### B.1 Capacidad de Supabase y dependencia del gráfico
- Plan Free: **205 de 500 MB** usados (lectura del 20-12).
- `portfolio_snapshots` recibe una fila cada 15 minutos por cartera activa (96 al día). Es la tabla que crece.
- El gráfico usa esas filas: **24 h y 7 días necesitan la resolución de 15 minutos; 30 días aguanta una fila diaria.**
- La consulta de adelgazamiento (resolución completa 35 días y luego una fila al día) está **escrita pero comentada** en `db/portfolio_snapshots_1.sql` («wire into the scheduler at activation»). No consta que esté programada. **Comprobar en `cron.job` (solo lectura) antes de crecer en usuarios.** Si no está, el espacio se acaba de forma lineal con las carteras activas.
- Un recorte de más de 35 días no rompe el gráfico de 24 h, 7 d ni 30 d.

### B.2 Rotación de credenciales (sin pedir secretos por chat)
Inventario a revisar por Rubén en cada panel: Supabase `service_role`, `AURIX_READ_TOKEN` (Founder), Stripe (claves LIVE y secreto del webhook), Twelve Data, CoinGecko, Resend o el proveedor de correo, y tokens de GitHub. Orden propuesto: crear la nueva clave → cambiarla en Vercel o Founder → redesplegar → comprobar (`npm run aurix:check`, `POST /api/billing/status`) → revocar la antigua. Para Founder · Crecimiento se recomienda una **clave restringida nueva de Stripe** solo con lectura de Checkout Sessions (`rk_…`). El código rechaza una `sk_`.

### B.3 Exportación y borrado de cuenta
- Exportación: desactivada desde la v584 (el código sigue intacto).
- Borrado: no hay autoservicio. Para atender una petición por correo: verificar que la pide el titular desde la dirección de la cuenta, borrar el usuario de Supabase Auth (las tablas con `on delete cascade` se borran con él), cancelar la suscripción en Stripe y conservar solo lo exigido por obligaciones legales (facturas), y responder en el plazo legal de un mes.

### B.4 Canal de soporte
El único canal publicado es el correo oficial del Aviso legal. La portada y la app no lo enlazan. Propuesta: un enlace «Ayuda» en el pie de la portada y en Ajustes que lleve a ese correo. Es copy y ubicación, así que lo decide Marketing y Rubén da el OK.

### B.5 Origen antiguo de GitHub Pages
El código ya no acepta `rbn888.github.io` (M.06: solo `app.aurixsystem.io` por defecto). Pero `ALLOWED_ORIGINS`, la variable de entorno de Vercel, **manda sobre el código** en los 5 endpoints públicos. Si todavía lo incluye, el origen antiguo sigue aceptado. Cierre: una línea en Vercel → `ALLOWED_ORIGINS=https://app.aurixsystem.io` → redesplegar → comprobar con `curl -H 'Origin: https://rbn888.github.io'` que no vuelve `access-control-allow-origin`.

## C. Costes
Nada de este documento genera gasto hasta que Rubén decida. Lo que tendría coste: Vercel Pro, un plan comercial de datos (Twelve Data Venture o equivalente), CoinGecko Basic.

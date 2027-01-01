# SEO · Encargo de Dirección del 01-01-2027

- Rama: `aurix/seo-enero-01`, en `~/claude-test/portfolio-enero`.
- Base: `eb270a90`, el origin/main del 01-01. En `landing/` solo se diferencia de lo publicado el 31-12 en Academy.
- **Nada está publicado y nada se ha enviado a buscadores.** Publicar requiere el OK de Rubén en el chat de SEO.

## Lotes (orden de publicación = orden de la tabla)

| Lote | Commits | Qué | URL |
|---|---|---|---|
| 1 · Herramienta | `e89285c3` + `e5257cfb` (revisión financiera R1–R4) + `4d6557e4` (revisión independiente) | Calculadora de rentabilidad con aportaciones y retiradas (TIR.NO.PER), con enlace contextual desde la CAGR | /herramientas/calculadoras/rentabilidad-cartera-aportaciones/ |
| 1b · App (generado) | `f200d77b` | `services/seo-resources.js` con el recurso nuevo. **Lo publica Ingeniería con la app**, subiendo `?v=4`→`?v=5` en login.html:428. Mientras no lo publique, el alta funciona igual y la atribución queda en «external» + `utm_content` | — |
| 2 · Oportunidad | `348146c5` | UF a pesos: valor del 01-01-2027 fechado en la etiqueta (SII 2027) y corrección del texto erróneo «dividendo en pesos» | /cl/conversores/convertir-uf-a-pesos/ |
| 3 · Técnico | `f140bdd9` | Rastreo repetible (`scripts/herramientas/rastreo.mjs` + `.test.mjs`) | — |
| 2b · Oportunidad (A100-01) | `2b604341` | UVA a pesos: valor del BCRA del 01-01-2027 (2.264,49) fechado en la etiqueta | /ar/conversores/convertir-uva-a-pesos/ |
| 3b · Técnico (A100-01) | `bfd9ca4c` | `<lastmod>` desde la edición de cada herramienta (148 de 162), `llms.txt` y rastreo sin contar los H1 dentro de `<script>` | /sitemap.xml · /llms.txt |
| 4 · Marketing | `fec01949` | Hoja `cierre-y-que-movio-cartera.xlsx` y `ejemplo-citable.html` (noindex,follow, fuera del sitemap) | /herramientas/descargas/… |

**Lo que no cambia:**
- Las páginas piloto A13 y sus recursos comunes, idénticos byte a byte (`tabla.mjs` y `recursos.css` incluidos).
- El cierre mensual, por la medición M2 hasta el 28-01.
- `login.html` y `app.js`.

## Herramienta

- **Cálculo:** la tasa r > −1 que anula Σ F/(1+r)^(días/365), entre −99,9999 % y +100.000 %, con el residuo comprobado. Los movimientos del mismo día se suman en céntimos.
- **Sin tasa, con el cambio en euros y el motivo:**
  - menos de 365 días;
  - una retirada seguida de una aportación (no se puede garantizar una única solución);
  - fuera del intervalo;
  - pérdida total o casi total, nombrada como tal.
- **El porcentaje:** se muestra con «−» tipográfico. Si el cambio es distinto de 0 pero el % redondea a 0, se muestra «−0,00 %» (pérdida) o «0,00 %» (ganancia inferior a 0,005 %). Nunca un 0 % por error.
- **Periodo medido explícito:** si algún día extremo suma 0 en neto, lo dice una nota.
- **Importes:** pegado en español o inglés. «1.000» o «1,000» se rechazan con un mensaje, por ambiguos.
- **Privacidad:** sin registro. Nada en la URL ni en el almacenamiento del navegador; la medición no lleva cifras.
- **Título:** «Calculadora de rentabilidad con aportaciones | Aurix». La propuesta de Dirección tenía 64 caracteres y la regla de la casa es 60 como máximo; «y retiradas» va en la descripción.
- **Autoría:** «Equipo Aurix · Edición del 1 de enero de 2027» y la metodología, como en el resto del sitio. **Un autor con nombre es decisión de Rubén**; no se inventa.
- **Enlace a la app:** `/herramientas/ir/rentabilidad-cartera-aportaciones/`, con la tarjeta «Ahora, con tu cartera real · Ver mi reparto». La frase de contexto del login no sale, porque su lista cerrada está en `login.html` y la app no se toca.
- **Enlace desde la CAGR:** sustituye su «Siguiente cálculo» (antes, recuperar una caída, que conserva 2 enlaces entrantes). Es la única salida contextual de la página y el encargo lo pide expresamente.

## Evidencias

- **Oráculo de Dirección:** 16/16, tolerancia 0,00001 p. p. (`docs/seo-enero01/QA/`). Segundo método: Newton.
- **Unitarias:** 126/126.
- **UI, 225/225** (`scripts/mkt/enero01-aportaciones-ui.mjs`, un navegador cada vez):
  - Chromium y WebKit a 320, 390, 768, 1440 y 1440 con zoom 200 %;
  - sin salto al recalcular ni al pasar por un error;
  - pegado en español e inglés, y la coma ambigua con el error asociado al campo;
  - bisiesto, doble toque, quitar sin perder el foco, vaciar y restaurar;
  - teclado y foco visible, incluidas las fechas en WebKit;
  - comparación sin tocar los datos;
  - impresión en negro, con la fuente;
  - sin JavaScript, CSV y sin fugas de datos.
- **Revisión financiera independiente:** R1 FAIL (6 hallazgos de texto y signo) → R2 FAIL (2) → R3 FAIL (1) → **R4 PASS**. Ningún hallazgo afectaba a la tasa.
- **Segunda revisión desde cero (técnica y editorial):** 15 puntos.
  - Corregidos: salto, impresión, lector de pantalla, afirmación sobre cuándo se gana, jerga, foco de fechas en WebKit, «Vaciar», manifiesto, oportunidades y README.
  - Pendientes de decisión: autor con nombre; el enlace a las comparativas (Marketing).
  - Aceptados: sin JavaScript los campos son editables pero no recalculan (mismo patrón que las demás herramientas con filas); «Restaurar» sin deshacer (patrón común).
- **Batería de diciembre sobre la versión final:** ver `evidencias/bateria.txt`.
- **Rastreo** (417 páginas, 162 indexables, 162 en el sitemap, profundidad máxima 2): 0 incidencias nuevas. Estado conocido:
  - Academy tiene 20 H1 (dueña: Academy);
  - 13 comparativas y la guía no son alcanzables desde la portada;
  - /compare/x y /guides/net-worth responden 200 con y sin barra final, con canonical sin barra (viene de antes).
- **Peso y tiempos:** ver `evidencias/peso-tiempos.txt`.
- **Producción (solo lectura):**
  - robots.txt igual al local;
  - Googlebot, Bingbot y OAI-SearchBot reciben 200;
  - las URL inexistentes dan 404 real.

## Visibilidad

- **robots:** sin cambios. Todo está permitido, incluido OAI-SearchBot; GPTBot no se toca.
- **IndexNow:** no hay clave publicada. Publicar una es decisión de Rubén.
- **Manifiesto para después de publicar:** inspección puntual en Google, una vez por URL, con el OK de Rubén:
  - …/herramientas/calculadoras/rentabilidad-cartera-aportaciones/ (nueva, ya en el sitemap)
  - …/cl/conversores/convertir-uf-a-pesos/
  - …/herramientas/calculadoras/rentabilidad-anualizada/
  - …/herramientas/ (catálogo)

## Indicadores de enero

- **UMA 2027:** el INEGI aún no la ha publicado (01-01). Control: 10-01.
- **UF:** SII, publicada hasta el 09-01.
- **IPC de diciembre de 2026 (pesetas):** pendiente de publicación por el INE.

## Publicación (solo con el OK de Rubén en el chat de SEO)

1. Comparar con origin/main:
   ```bash
   cd ~/claude-test/portfolio-enero && git fetch origin && git diff --stat eb270a90 origin/main -- landing scripts/herramientas services
   ```
   Si solo cambian ficheros ajenos, `git rebase origin/main`.
2. Regenerar y probar:
   ```bash
   node scripts/herramientas/generar.mjs && git status --short
   ```
   El estado tiene que salir vacío. Después, `node --test scripts/herramientas/*.test.mjs`.
3. Publicar sin force: `git push origin HEAD:main`.
4. Comprobar en producción:
   - Vercel en «success»;
   - `cmp` de los ficheros de `landing/` cambiados, en dos pasadas;
   - pilotos en producción 31/31.
5. Avisar a Marketing (campaña A y URL de la hoja) y a Ingeniería (`seo-resources.js` y `?v=5`).

## Reversión

- **Todo:** `git revert --no-edit bfd9ca4c 2b604341 fec01949 4d6557e4 e5257cfb 348146c5 f140bdd9 f200d77b e89285c3`.
- **Herramienta sola:** `4d6557e4 e5257cfb f200d77b e89285c3`.
- **UF sola:** `348146c5`.
- **UVA sola:** `2b604341`.
- **lastmod, llms.txt y rastreo:** `bfd9ca4c`.
- **Descargas de Marketing:** `fec01949`.

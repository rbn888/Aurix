# AUR-010 · SEO y contenidos

## 1. Comprobaciones (local, `scripts/mkt/aur010-seo-check.mjs` · 24/24)
- En el HTML inicial, sin JavaScript, `/` y `/en/` tienen cada una su `lang`, título, descripción, H1 con texto, canonical propio, hreflang recíproco más `x-default` y Open Graph con su URL y su imagen.
- **Tras hidratar,** un robot sigue en la misma URL y el mismo idioma. Una persona cambia de idioma con el interruptor (17/17 en `aur001-landing-test.mjs`, que incluye recordar la elección).
- El **sitemap** incluye `/` y `/en/`, y **robots.txt** permite las dos.
- **Sin restos antiguos:** ni en el HTML (se actualizaron dos comentarios internos), ni en el JS de la portada (206 claves retiradas en AUR-001), ni en las 6 comparativas, ni en sus datos estructurados.
- **Enlaces internos:** todos existen. La portada enlaza al catálogo `/herramientas/`.
- **Pendiente tras un despliegue autorizado:** Bing Webmaster Tools e inspección de la indexación pública.

## 2. Catálogo accesible
- La portada enlaza a `/herramientas/` desde el pie, y cada herramienta enlaza al hub, a la metodología y a su botón hacia la app.
- **Oportunidad, no hecha:** las 6 comparativas y la guía de patrimonio neto solo existen en inglés y no se enlazan desde la portada en español. Enlazarlas desde `/` llevaría a páginas en inglés. Propuesta: versiones en español primero y enlace después.

## 3. Herramientas existentes para el contenido (rutas comprobadas)
`/es/calculadoras/prestamo-personal/` · `/es/calculadoras/tae-prestamo/` · `/herramientas/plantillas/patrimonio-neto-personal/` · `/herramientas/conversores/patrimonio-neto/` · `/herramientas/plantillas/control-gastos-mensuales/`. Inventario completo de las 131 URL: `INVENTARIO-SEO.csv` (entrega anterior).

## 4. Borradores para X (sin hashtags ni viñetas, «Aurix» en el texto)
**X1 · Coste de un préstamo** · campaña `utm_source=x&utm_medium=social&utm_campaign=prestamos&utm_content=x01`
> Pedir 6.000 € a 4 años no cuesta 6.000 €. A la cuota hay que sumarle los intereses y, a veces, comisiones de apertura que solo aparecen en la TAE. Antes de firmar, mira cuánto devuelves en total y compáralo con otra oferta. Calcúlalo con tus números: aurixsystem.io/es/calculadoras/prestamo-personal/?utm_source=x&utm_medium=social&utm_campaign=prestamos&utm_content=x01

**X2 · Importación** · `utm_campaign=importacion&utm_content=x02`
> Si llevas tus inversiones en un Excel o en la app de tu bróker, no tienes que volver a teclearlas. Subes el archivo a Aurix, revisas lo que ha reconocido y confirmas. El archivo se lee en tu dispositivo y no se sube a ningún servidor. Gratis: app.aurixsystem.io/login.html?utm_source=x&utm_medium=social&utm_campaign=importacion&utm_content=x02

**X3 · Seguimiento de inversiones** · `utm_campaign=seguimiento&utm_content=x03`
> Para saber cómo va tu dinero no basta con mirar cada app por separado. Apunta lo que tienes en cada sitio y réstale lo que debes: ese es tu patrimonio neto, y verlo una vez al mes ya te da una foto honesta. Plantilla gratis: aurixsystem.io/herramientas/plantillas/patrimonio-neto-personal/?utm_source=x&utm_medium=social&utm_campaign=seguimiento&utm_content=x03

## 5. Guiones breves para reels (formato de `REELS-FORMATO.md`, 30–40 s)
**R1 · Lo que cuesta de verdad un préstamo** · `utm_source=instagram&utm_medium=reel&utm_campaign=prestamos&utm_content=r01`
> Gancho: «¿Cuánto cuesta de verdad pedir 6.000 €?» · Explicación: Marta pide un préstamo de 6.000 € a 4 años. Mira la cuota y le parece asumible, pero al sumar todas las cuotas devuelve bastante más, y la comisión de apertura solo se ve en la TAE. · Clave: «Mira el total que devuelves, no solo la cuota.» · Cierre: calculadora de préstamo personal.

**R2 · Tu cartera sin teclear** · `utm_campaign=importacion&utm_content=r02`
> Gancho: «¿Llevas tus inversiones en un Excel?» · Explicación: Pablo tiene el informe de su bróker. Lo sube, Aurix reconoce cada activo con cantidad y precio, él revisa y confirma. El archivo no sale de su móvil. · Clave: «Tu cartera, sin volver a teclearla.» · Cierre: app y logotipo (pieza de producto).

**R3 · Una foto de tu patrimonio** · `utm_campaign=seguimiento&utm_content=r03`
> Gancho: «¿Sabes cuánto tienes de verdad?» · Explicación: lo que tienes en el banco, en el bróker y en cripto, menos lo que debes. Hacerlo una vez al mes da una foto honesta de cómo vas, sin mirar las apps cada día. · Clave: «Patrimonio neto: lo que tienes menos lo que debes.» · Cierre: plantilla de patrimonio neto.

Reglas aplicadas en las seis piezas:
- sin recomendaciones de inversión ni promesas de rentabilidad;
- sin cifras fiscales (ninguna pieza las usa);
- las cifras de ejemplo deben comprobarse en la calculadora antes de publicar;
- cada pieza tiene su campaña, que la atribución de AUR-008 conserva hasta el registro.

**Oportunidad sin herramienta:** no existe una página pública sobre la importación (todo lleva a la app). Una página `/importar-cartera/` explicaría formatos y brókers y posicionaría búsquedas del tipo «importar cartera Degiro». No hay enlaces inventados.

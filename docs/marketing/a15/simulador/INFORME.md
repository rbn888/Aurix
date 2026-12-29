# A15 · Bloque D — Simulador «¿Qué pasaría si esta empresa subiera o bajara?» (A14 §1-2)

29 de diciembre de 2026 · rama privada `aurix/a15-simulador` (base `origin/main` `ef07a6a2`) · **nada publicado, nada fusionado, nada enviado**.

## 1. Qué había antes

- La calculadora `/herramientas/calculadoras/exposicion-indirecta/` ya existía (generador `scripts/herramientas/cartera.mjs` + `generar.mjs`, página en `landing/herramientas/calculadoras/exposicion-indirecta/index.html`). Calculaba la exposición conjunta (directa + fondo A × peso + fondo B × peso) y su % de la cartera.
- **No tenía** el bloque de «qué pasaría si sube o baja». Lo más parecido estaba en otra página (`peso-inversion-cartera`, con un campo de variación para UNA inversión). No se creó otra página: el bloque va en la misma URL.
- La página ya tenía tres enlaces al alta, todos a `/herramientas/ir/exposicion-indirecta/` (cabecera «Probar Aurix», resultado y tarjeta final).

## 2. Qué he cambiado (commits en la rama, sin push)

| Commit | Qué hace |
|---|---|
| `f380a80d` | Bloque nuevo bajo el resultado existente: botones −20 %, −10 %, +10 % y un campo con signo; desglose por posición directa, fondo A y fondo B; variación en dinero y en %; valor final; aviso accesible al confirmar; texto de supuestos; enlace único «Ver el reparto de mi cartera en Aurix» al alta que ya existía y la frase «En Aurix podrás añadir tus posiciones. Los datos de este ejemplo se quedan aquí». Módulo nuevo `landing/herramientas/assets/impacto.mjs`, estilos al final de `recursos.css`, una línea en `generar.mjs` (punto de inserción `tras`) y la ficha en `cartera.mjs`. |
| `cdde66eb` | Pruebas unitarias `scripts/herramientas/a15-simulador.test.mjs` (casos del §2 y bordes). |
| `518c2ce0` | Corrección visual tras ver las capturas: el «%» ya no se separa de su cifra al saltar de línea y la ayuda del campo va en su propia línea. |
| `f9bb0c13` | Prueba de navegador `scripts/mkt/a15-simulador.mjs`. |
| (último commit) | Este informe y las capturas. |

Cómo funciona, en claro:

- **No pide los datos otra vez.** Lee los campos de la calculadora de arriba solo cuando el resultado de arriba es válido. Las validaciones (total mayor que 0, pesos de 0 a 100, posiciones que no superan el total, fecha, moneda) son las de la herramienta original; no se han copiado las de la demo.
- **Cálculo:** exposición E = directa + A × a/100 + B × b/100; impacto = E × cambio/100; variación % = 100 × impacto/total; valor final = total + impacto. Se multiplica antes de dividir para no arrastrar decimales binarios y **solo se redondea al mostrar**, con el mismo formato de la herramienta (`mostrar` de `calculo.mjs`, es-ES, moneda elegida; CLP sin decimales).
- **Signos con texto y cifra:** «tu cartera bajaría 76,00 EUR (−0,76 %)», y en la tabla «−24,00 EUR», «+38,00 EUR». Un valor que se muestra como cero no lleva signo (nunca «−0,00»).
- **Campo:** admite coma o punto, signo «-», «−» o «+», hasta 2 decimales, «%» opcional, 0 y −100 válidos; rechaza vacío, menos de −100, más de 1.000 (el mismo límite de la variación de `peso-inversion-cartera`), no numéricos, «Infinity» y separadores de miles.
- **Resultado obsoleto:** si cambias un dato de arriba se recalcula; si el dato de arriba o el cambio no valen, el resultado desaparece y aparece el motivo.
- **Aviso accesible:** una región `role="status"` lee la frase del resultado solo al confirmar (botón, Intro o salir del campo), no a cada tecla ni al cargar.
- **Sin JavaScript** el bloque no aparece; la calculadora sigue mostrando el ejemplo y queda el enlace a `peso-inversion-cartera` (el «Siguiente cálculo» de siempre y una nota `noscript`).
- **Privacidad:** el módulo no escribe en la URL, ni en almacenamiento del navegador, ni hace peticiones. El enlace nuevo lleva la etiqueta fija `data-cta="simulador"` en el evento de clic que ya existía (solo ruta y ubicación, ningún importe). No se ha añadido ninguna analítica nueva.
- **Promesa de la app comprobada en el código:** la app tiene «Añadir activo» manual; ni la app ni la pantalla de alta (`login.html`) dicen que detecten la composición de los fondos ni que importen la simulación. La pantalla de alta no tiene frase de contexto para `from=exposicion-indirecta` (no la he tocado).
- **Gratis vs Premium:** la calculadora y el simulador son gratis y sin cuenta, como antes. No hay nada Premium en esta página.
- Sin cambios en título, H1, canonical, cálculo previo, portada V7, `login.html`, `app.js`, precios ni pagos.

## 3. Pruebas y resultados reales

| Batería | Resultado |
|---|---|
| `node prueba.cjs` (demo de referencia, carpeta del encargo) | **16 casos correctos** |
| `node interfaz.cjs` (demo, controles simulados) | **4 pruebas correctas** |
| `navegador.cjs` adaptado a `playwright-core` de `/private/tmp/aurix-pw` (demo, Chromium, 5 anchos) | **5/5 OK** (320, 390, 768, 1024, 1440). La copia adaptada está en el scratchpad de la sesión, no en el repo. |
| `node --test scripts/herramientas/` (todas, incluidas las 9 nuevas) | **85/85 pass, 0 fail** |
| `node scripts/mkt/a15-simulador.mjs` (página real generada, Chromium + WebKit) | **482/482 PASS** en la ejecución final. La primera ejecución dio 470/482: los 12 fallos eran una expectativa mía mal escrita (esperaba 3,3 % en el resultado principal y lo correcto es 3,8 % = 380/10.000), no un fallo de la página. |
| `node scripts/aurix-ci-gate.mjs` (CI completa) | **GO 465/465** (ver §3.1) |

Casos de aceptación cubiertos (unitarios y en navegador): −20 % → −76 € (−24, −36, −16), −0,76 %, 9.924 €; +10 % → +38 €, +0,38 %, 10.038 €; −100 % → −380 €, −3,80 %, 9.620 €; ejemplo público −20 % → −216 €, −1,08 %, 19.784 €; exposición cero, cambio cero, un solo fondo (−0,25 / 99,75), pesos inválidos (101 %), total cero o vacío, posiciones por encima del total, campo borrado, céntimos (−0,004 → «0,00 EUR» sin signo), moneda USD y CLP. La exposición del simulador se compara con la de la calculadora original para varios datos (es la misma cifra).

La prueba de navegador recorre: 320/390/768/1024/1440 y zoom 200 % (720 px con densidad 2) en los dos motores; teclado (Tab hasta −20 %/−10 %, Intro, Tab hasta el campo, escribir «−5,5» e Intro; en WebKit con Alt+Tab, como el resto de sondas del repo); foco visible; navegador en es-ES y en-US (las cifras salen en formato es-ES porque la página está en español); errores y signos; valores largos (billones) sin desborde horizontal; sin errores de JavaScript; con importes ficticios reconocibles, **ninguna petición de red ni la URL los contiene** y no se guarda nada en el navegador; el clic en el enlace llega a `app.aurixsystem.io/login.html?…&from=exposicion-indirecta` sin importes; título, canonical, H1, cálculo previo (5,4 % · 500 · 580 · 1.080) y enlaces intactos; sin JavaScript el bloque no se ve y la alternativa a `peso-inversion-cartera` sí.

### 3.1 CI completa

`node scripts/aurix-ci-gate.mjs` sobre `f9bb0c13`: **GO — 465/465 harnesses, 0 fallos, P0 PASS, 526 s**. (Esa batería cubre la app y sus motores; el cambio no toca la app, así que confirma que no se ha roto nada fuera de la página, no el simulador en sí.)

## 4. Capturas (primer caso del encargo: 10.000 €, 120 €, 3.000 € al 6 %, 2.000 € al 4 %, −20 %)

En `docs/marketing/a15/simulador/capturas/`:

- Móvil 390: `caso1-chromium-movil-390.png`, `caso1-webkit-movil-390.png` (y recortes `*-390-simulador.png`, `*-390-calculadora.png`).
- Escritorio 1440: `caso1-chromium-escritorio-1440.png`, `caso1-webkit-escritorio-1440.png` (y recortes `*-1440-simulador.png`, `*-1440-calculadora.png`).

Las capturas se regeneran con la prueba de navegador. Datos ficticios.

## 5. Limitaciones y pendiente

- **Safari físico (iPhone/Mac) pendiente**: solo se ha probado WebKit de Playwright. En iPhone el campo usa el teclado de texto (para que exista la tecla «menos»), no el numérico.
- El desglose redondea cada línea por separado; en casos de céntimos sueltos la suma de las tres líneas mostradas puede diferir en 0,01 del total mostrado (el total es el exacto redondeado una vez).
- El enlace nuevo comparte la ruta `/herramientas/ir/exposicion-indirecta/` con los otros tres: **la visita a esa ruta no dice qué enlace se pulsó**. Solo el evento de clic existente lleva `lugar: "simulador"`; si ese evento no se puede leer, el enlace concreto es ND.
- La página ahora tiene cuatro enlaces a Aurix (tres de antes y el del simulador). No he quitado ninguno para no cambiar el recorrido medido.
- No he hecho los bloques A, B, C, E, F ni G de la Intervención 15, ni el §3 (medición) del A14: fuera de este encargo.
- Producción no se ha comprobado ni tocado: todo lo de arriba es la rama privada servida en local.

## 6. Cómo verlo en local

```bash
cd /Users/ruben/claude-test/portfolio-a15-simulador
python3 -m http.server 8080 --bind 127.0.0.1 --directory landing
```

Abre http://127.0.0.1:8080/herramientas/calculadoras/exposicion-indirecta/ (los enlaces a la app apuntan a producción; no hace falta pulsarlos).

Repetir las pruebas:

```bash
node --test scripts/herramientas/
node scripts/mkt/a15-simulador.mjs        # PW_CORE=/ruta/a/playwright-core si no está en /private/tmp/aurix-pw
```

## 7. Marcha atrás

```bash
git revert <hash-del-commit-del-informe> f9bb0c13 518c2ce0 cdde66eb f380a80d
node scripts/herramientas/generar.mjs   # vuelve a generar la página sin el bloque
```

Revertir solo `f380a80d` y `518c2ce0` (con sus pruebas `cdde66eb` y `f9bb0c13`) deja la página exactamente como en `ef07a6a2`.

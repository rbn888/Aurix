// Comparativas en español (Marketing, 28-12-2026): /es/comparar/aurix-vs-<marca>/ a partir de las inglesas de /compare/<marca>.
// Misma maqueta, mismas cifras y mismas fuentes (revisadas el 28-12-2026); sólo cambia el idioma, las URL y la atribución.
// Añade hreflang es/en/x-default en las dos versiones. Idempotente: se puede volver a ejecutar tras cambiar una inglesa.
// Uso: node scripts/mkt/comparativas-es.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '../../landing');
const SITIO = 'https://aurixsystem.io';
const MARCAS = ['kubera', 'delta', 'getquin', 'sharesight', 'snowball', 'empower'];
const NOMBRE = { kubera: 'Kubera', delta: 'Delta', getquin: 'getquin', sharesight: 'Sharesight', snowball: 'Snowball Analytics', empower: 'Empower' };
const urlEn = m => `${SITIO}/compare/${m}`;
const urlEs = m => `${SITIO}/es/comparar/aurix-vs-${m}/`;

// Textos comunes de la maqueta.
const COMUN = [
  ['Aurix home', 'Aurix, página principal'], ['Primary', 'Principal'],
  ['>Plans<', '>Planes<'], ['>FAQ<', '>Preguntas<'], ['>Log in<', '>Entrar<'],
  ['aria-label="Breadcrumb"', 'aria-label="Migas de pan"'], ['<span>/</span>Compare<span>/</span>', '<span>/</span>Comparar<span>/</span>'],
  ['<p class="eyebrow">Comparison</p>', '<p class="eyebrow">Comparativa</p>'],
  ['>Start free<', '>Empieza gratis<'], ['>See the comparison<', '>Ver la comparativa<'],
  ['Free plan with no asset limit. No bank or broker connection needed.', 'Plan gratuito sin límite de activos. No hace falta conectar tu banco ni tu bróker.'],
  ['aria-label="Overview"', 'aria-label="Resumen"'],
  ['>Side by side<', '>Frente a frente<'], ['Features and pricing as published by each company.', 'Funciones y precios tal como los publica cada empresa.'],
  [': feature and pricing comparison', ': comparativa de funciones y precios'], ['>Feature<', '>Función<'],
  ['aria-label="Which one fits you"', 'aria-label="Cuál te encaja"'], ['>Which one fits you<', '>Cuál te encaja<'],
  ['See what your wealth depends on.', 'Mira de qué depende tu patrimonio.'],
  ["Bring your investments together in one place and see what's happening with your money.", 'Reúne tus inversiones en un solo lugar y mira qué está pasando con tu dinero.'],
  ['Free plan, no asset limit · Premium €7.99/month or €69.99/year', 'Plan gratuito sin límite de activos · Premium 7,99 €/mes o 69,99 €/año'],
  ['aria-label="Sources and notes"', 'aria-label="Fuentes y notas"'], ['<h4>Sources</h4>', '<h4>Fuentes</h4>'],
  ['<h4>About this comparison</h4>', '<h4>Sobre esta comparativa</h4>'],
  ['This page compares product features only. It is not financial advice and does not recommend any product or investment.', 'Esta página solo compara funciones de producto. No es asesoramiento financiero ni recomienda ningún producto ni inversión.'],
  ['Third-party prices and features may change and may vary by country. Last checked October 2026.', 'Los precios y funciones de terceros pueden cambiar y variar según el país. Última revisión: diciembre de 2026.'],
  ['aria-label="Other comparisons"', 'aria-label="Otras comparativas"'], ['<span>More comparisons</span>', '<span>Más comparativas</span>'],
  ['>Net worth guide<', '>Guía de patrimonio neto (en inglés)<'],
  ['Wealth Intelligence Platform', 'Plataforma de inteligencia patrimonial'],
  ['<h4>Platform</h4>', '<h4>Plataforma</h4>'], ['<h4>Compare</h4>', '<h4>Comparar</h4>'], ['<h4>Social</h4>', '<h4>Redes</h4>'],
  ['>Privacy<', '>Privacidad<'], ['>Terms<', '>Condiciones<'], ['>Legal notice<', '>Aviso legal<'], ['>Support<', '>Soporte<'],
  // Filas de la tabla.
  ['<th scope="row">Focus</th>', '<th scope="row">Enfoque</th>'], ['<th scope="row">Price</th>', '<th scope="row">Precio</th>'],
  ['<th scope="row">Trial / free</th>', '<th scope="row">Prueba / gratis</th>'], ['<th scope="row">Free plan</th>', '<th scope="row">Plan gratuito</th>'],
  ['<th scope="row">Paid plans</th>', '<th scope="row">Planes de pago</th>'], ['<th scope="row">How data gets in</th>', '<th scope="row">Cómo entran los datos</th>'],
  ['<th scope="row">Buy/sell recommendations</th>', '<th scope="row">Recomendaciones de compra o venta</th>'],
  ['<th scope="row">Holds or moves your money</th>', '<th scope="row">Guarda o mueve tu dinero</th>'],
  ['<th scope="row">Social community</th>', '<th scope="row">Comunidad social</th>'], ['<th scope="row">Social features</th>', '<th scope="row">Funciones sociales</th>'],
  ['<th scope="row">Connected financial accounts</th>', '<th scope="row">Cuentas financieras conectadas</th>'],
  ['<th scope="row">Budgeting</th>', '<th scope="row">Presupuestos</th>'], ['<th scope="row">Advice</th>', '<th scope="row">Asesoramiento</th>'],
  ['Understanding composition: concentrations, split, changes', 'Entender la composición: concentraciones, reparto y cambios'],
  ['Understanding composition and concentrations', 'Entender la composición y las concentraciones'],
  ['Understanding the composition and concentrations of your wealth', 'Entender la composición y las concentraciones de tu patrimonio'],
  ['Free to start. Premium €7.99/month or €69.99/year', 'Gratis para empezar. Premium 7,99 €/mes o 69,99 €/año'],
  ['€7.99/month or €69.99/year', '7,99 €/mes o 69,99 €/año'],
  ['Free plan, no asset limit', 'Plan gratuito sin límite de activos'], ['Yes, no asset limit', 'Sí, sin límite de activos'], ['>No asset limit<', '>Sin límite de activos<'],
  ['Manual entry or Excel/CSV import (read on your device). No bank or broker connection', 'A mano o importando un Excel/CSV (se lee en tu dispositivo). Sin conectar banco ni bróker'],
  ['Manual entry or Excel/CSV import (read on your device)', 'A mano o importando un Excel/CSV (se lee en tu dispositivo)'],
  ['<td class="col-aurix">No</td>', '<td class="col-aurix">No</td>'],
];

// Textos propios de cada comparativa (inglés exacto → español).
const PROPIO = {
  kubera: [
    ['Kubera is a complete multi-entity balance sheet from $250/year. Aurix shows what your wealth depends on, free with no asset limit. See when each fits.', 'Kubera es un balance patrimonial completo y multientidad desde 250 $/año. Aurix te muestra de qué depende tu patrimonio, gratis y sin límite de activos.'],
    ['Aurix vs Kubera: Features and Pricing Compared', 'Aurix vs Kubera: funciones y precios comparados'],
    ['A complete balance sheet, or a clear reading of your wealth?', '¿Un balance completo o una lectura clara de tu patrimonio?'],
    ['Kubera is a very complete personal balance sheet, built for complex wealth: it connects to thousands of banks and brokerages through aggregators, tracks crypto and DeFi, real estate, alternative assets and multi-entity structures', 'Kubera es un balance personal muy completo, pensado para patrimonios complejos: se conecta a miles de bancos y brókeres a través de agregadores y sigue cripto y DeFi, inmuebles, activos alternativos y estructuras con varias entidades'],
    ['. It costs $250/year (Essentials) or $2,500/year (Black, for multiple people, trusts and companies)', '. Cuesta 250 $/año (Essentials) o 2.500 $/año (Black, para varias personas, fideicomisos y sociedades)'],
    [', with a 14-day trial and no permanent free plan indicated', ', con 14 días de prueba y sin un plan gratuito permanente indicado'],
    ['Aurix starts from a different question: <strong>what does your wealth really depend on?</strong> It brings stocks, ETFs, funds, crypto, metals, real estate and cash into one view, and Intelligence shows which positions carry the most weight, how your wealth is split and what has changed.', 'Aurix parte de otra pregunta: <strong>¿de qué depende de verdad tu patrimonio?</strong> Reúne acciones, ETF, fondos, cripto, metales, inmuebles y liquidez en una sola vista, e Intelligence te muestra qué posiciones pesan más, cómo se reparte tu patrimonio y qué ha cambiado.'],
    ['Complete, multi-entity balance sheet', 'Balance completo y multientidad'],
    ['$250/year Essentials; $2,500/year Black', 'Essentials 250 $/año; Black 2.500 $/año'],
    ['14-day trial', '14 días de prueba'],
    ['Aggregators (read-only), Web Sync or manual entry', 'Agregadores (solo lectura), Web Sync o a mano'],
    ['Does not sell financial products', 'No vende productos financieros'],
    ['When Kubera fits better', 'Cuándo encaja mejor Kubera'],
    ['Choose Kubera if you manage wealth across several entities, want automatic syncing with your banks, or need features such as access for heirs', 'Elige Kubera si gestionas patrimonio en varias entidades, quieres sincronizar tus bancos automáticamente o necesitas funciones como el acceso para herederos'],
    ['When Aurix fits better', 'Cuándo encaja mejor Aurix'],
    ['Choose Aurix if you want to see at a glance what carries the weight in your portfolio, without connecting any account and starting for free.', 'Elige Aurix si quieres ver de un vistazo qué pesa más en tu cartera, sin conectar ninguna cuenta y empezando gratis.'],
    ['Kubera, home page', 'Kubera, página principal'],
    ['Kubera Help, “What is Kubera Black” (Essentials vs Black)', 'Ayuda de Kubera, «What is Kubera Black» (Essentials frente a Black)'],
    ['Kubera, Net Worth Tracker (pricing, 14-day trial)', 'Kubera, Net Worth Tracker (precios, 14 días de prueba)'],
    ['Kubera, Wealth Tracker (read-only connections, manual entry)', 'Kubera, Wealth Tracker (conexiones de solo lectura, entrada a mano)'],
  ],
  delta: [
    ['Delta&#x27;s free plan tracks up to 10 assets; Aurix&#x27;s has no asset limit and shows what carries the weight in your wealth. Compare features and pricing.', 'El plan gratuito de Delta sigue hasta 10 activos; el de Aurix no tiene límite y te muestra qué pesa más en tu patrimonio. Compara funciones y precios.'],
    ['Aurix vs Delta: Portfolio Tracker Comparison', 'Aurix vs Delta: comparativa de apps para seguir tu cartera'],
    ['Tracking your investments, or understanding what they weigh together.', 'Seguir tus inversiones o entender cuánto pesan juntas.'],
    ['Delta is an investment tracker with connections to brokers, exchanges and wallets, unlimited even on the free plan', 'Delta es una app para seguir inversiones con conexiones a brókeres, exchanges y monederos, ilimitadas incluso en el plan gratuito'],
    ['. Its free plan tracks up to 10 assets and 1 portfolio; PRO raises that to 40 assets and PRO+ makes it unlimited', '. Su plan gratuito sigue hasta 10 activos y 1 cartera; PRO sube a 40 activos y PRO+ los hace ilimitados'],
    ['. PRO costs $6.99/month or $53.88/year, and PRO+ $13.99/month or $107.88/year; prices may vary by location', '. PRO cuesta 6,99 $/mes o 53,88 $/año, y PRO+ 13,99 $/mes o 107,88 $/año; los precios pueden variar según el país'],
    ['Aurix’s free plan has no asset limit, and it focuses on the combined reading: which positions carry the most weight, how your wealth is split (including metals, real estate and cash) and what has changed.', 'El plan gratuito de Aurix no tiene límite de activos y se centra en la lectura de conjunto: qué posiciones pesan más, cómo se reparte tu patrimonio (metales, inmuebles y liquidez incluidos) y qué ha cambiado.'],
    ['Investment tracking and analytics', 'Seguimiento y análisis de inversiones'],
    ['Up to 10 assets and 1 portfolio', 'Hasta 10 activos y 1 cartera'],
    ['PRO $6.99/month; PRO+ $13.99/month (varies by location)', 'PRO 6,99 $/mes; PRO+ 13,99 $/mes (varía según el país)'],
    ['Connections to brokers, exchanges and wallets', 'Conexiones a brókeres, exchanges y monederos'],
    ['When Delta fits better', 'Cuándo encaja mejor Delta'],
    ['Choose Delta if you want your accounts synced automatically and detailed tracking of prices and gains', 'Elige Delta si quieres sincronizar tus cuentas automáticamente y seguir al detalle precios y ganancias'],
    ['When Aurix fits better', 'Cuándo encaja mejor Aurix'],
    ['Choose Aurix if you hold more than 10 assets, want to start free without connecting any account, and care about what really carries the weight across the whole.', 'Elige Aurix si tienes más de 10 activos, quieres empezar gratis sin conectar ninguna cuenta y te importa qué pesa de verdad en el conjunto.'],
    ['Delta, PRO plans (prices in USD; may vary by location)', 'Delta, planes PRO (precios en dólares; pueden variar según el país)'],
    ['Delta Academy, “Introducing Delta PRO &amp; PRO+” (asset limits)', 'Delta Academy, «Introducing Delta PRO &amp; PRO+» (límites de activos)'],
    ['Delta Support, “Delta PRO and PRO+” (connections on the free plan)', 'Soporte de Delta, «Delta PRO and PRO+» (conexiones en el plan gratuito)'],
  ],
  getquin: [
    ['getquin is an all-in-one finance app with a community. Aurix is a focused tool to see what your wealth depends on, free with no asset limit. Compare them.', 'getquin es una app de finanzas todo en uno con comunidad. Aurix es una herramienta centrada en ver de qué depende tu patrimonio, gratis y sin límite de activos.'],
    ['Aurix vs getquin: Portfolio Tracker Comparison', 'Aurix vs getquin: comparativa de apps para seguir tu cartera'],
    ['An all-in-one finance app, or a clear reading of your wealth.', 'Una app de finanzas todo en uno o una lectura clara de tu patrimonio.'],
    ['getquin is a very broad platform: a portfolio tracker that is free for the basics', 'getquin es una plataforma muy amplia: un seguidor de cartera gratuito en lo básico'],
    [', unlimited bank and broker connections', ', conexiones ilimitadas con bancos y brókeres'],
    [', dividends, ETF analysis (DeepDive)', ', dividendos, análisis de ETF (DeepDive)'],
    [', spending and budgets, goals, AI and an investor community', ', gastos y presupuestos, objetivos, IA y una comunidad de inversores'],
    ['. Premium costs €89.99/year and Wealth €149.99/year, taxes excluded', '. Premium cuesta 89,99 €/año y Wealth 149,99 €/año, impuestos aparte'],
    ['Aurix does one thing with focus: it brings your investments into one view and shows what carries the most weight, how your wealth is split and what has changed. No bank connection, no social feed and no buy or sell recommendations.', 'Aurix hace una cosa y la hace con foco: reúne tus inversiones en una sola vista y te muestra qué pesa más, cómo se reparte tu patrimonio y qué ha cambiado. Sin conectar el banco, sin red social y sin recomendaciones de compra o venta.'],
    ['Tracker + dividends + personal finance + community', 'Seguimiento + dividendos + finanzas personales + comunidad'],
    ['Yes, core features', 'Sí, funciones básicas'],
    ['Premium €89.99/year; Wealth €149.99/year (+ taxes)', 'Premium 89,99 €/año; Wealth 149,99 €/año (+ impuestos)'],
    ['API (2,000+ banks and brokers), CSV or manual', 'API (más de 2.000 bancos y brókeres), CSV o a mano'],
    ['When getquin fits better', 'Cuándo encaja mejor getquin'],
    ['Choose getquin if you’re interested in dividends, syncing your accounts and a community to share ideas', 'Elige getquin si te interesan los dividendos, sincronizar tus cuentas y una comunidad para compartir ideas'],
    ['When Aurix fits better', 'Cuándo encaja mejor Aurix'],
    ['Choose Aurix if you prefer a focused tool, with no accounts to connect, to see clearly what your wealth depends on before your next decision.', 'Elige Aurix si prefieres una herramienta centrada, sin cuentas que conectar, para ver con claridad de qué depende tu patrimonio antes de tu próxima decisión.'],
    ['getquin, Pricing', 'getquin, precios'],
    ['getquin, Portfolio Tracker', 'getquin, seguimiento de cartera'],
    ['getquin on the App Store (app description)', 'getquin en el App Store (descripción de la app)'],
  ],
  sharesight: [
    ['Sharesight&#x27;s free plan tracks up to 10 holdings; Aurix&#x27;s has no asset limit and shows what your wealth depends on. Compare features and pricing.', 'El plan gratuito de Sharesight sigue hasta 10 posiciones; el de Aurix no tiene límite y te muestra de qué depende tu patrimonio. Compara funciones y precios.'],
    ['Aurix vs Sharesight: Portfolio Tracker Comparison', 'Aurix vs Sharesight: comparativa de apps para seguir tu cartera'],
    ['Aurix, wealth intelligence platform', 'Aurix, plataforma de inteligencia patrimonial'],
    ['Performance and tax reporting, or a clear reading of your wealth.', 'Informes de rentabilidad e impuestos o una lectura clara de tu patrimonio.'],
    ['Sharesight is a portfolio tracker built around performance and tax reporting. It brings stocks, ETFs, dividends, precious metals, brokers and global markets into one view, and integrates with hundreds of brokers and finance apps', 'Sharesight es un seguidor de cartera centrado en los informes de rentabilidad e impuestos. Reúne acciones, ETF, dividendos, metales preciosos, brókeres y mercados de todo el mundo en una sola vista, y se integra con cientos de brókeres y apps financieras'],
    ['. Its free plan covers 1 portfolio and 10 holdings, closed ones included; paid plans run from $7 to $23.25 per month, billed annually', '. Su plan gratuito cubre 1 cartera y 10 posiciones, cerradas incluidas; los planes de pago van de 7 $ a 23,25 $ al mes, con facturación anual'],
    ['Aurix starts from a different question:', 'Aurix parte de otra pregunta:'],
    ['what does your wealth really depend on?', '¿de qué depende de verdad tu patrimonio?'],
    ['Its free plan has no asset limit. It brings stocks, ETFs, funds, crypto, metals, real estate and cash into one view, and Intelligence shows which positions carry the most weight, how your wealth is split and what has changed.', 'Su plan gratuito no tiene límite de activos. Reúne acciones, ETF, fondos, cripto, metales, inmuebles y liquidez en una sola vista, e Intelligence te muestra qué posiciones pesan más, cómo se reparte tu patrimonio y qué ha cambiado.'],
    ['Performance, dividend and tax reporting', 'Informes de rentabilidad, dividendos e impuestos'],
    ['1 portfolio, 10 holdings (closed ones included)', '1 cartera, 10 posiciones (cerradas incluidas)'],
    ['Starter $7, Standard $18, Premium $23.25 per month, billed annually; taxes may apply', 'Starter 7 $, Standard 18 $, Premium 23,25 $ al mes, con facturación anual; pueden aplicarse impuestos'],
    ['Broker and app integrations, trade confirmation email imports', 'Integraciones con brókeres y apps, importación de correos de confirmación de operaciones'],
    ['No. Aurix cannot move funds', 'No. Aurix no puede mover fondos'],
    ['No. Not a bank, broker or trading platform', 'No. No es un banco, un bróker ni una plataforma de trading'],
    ['When Sharesight fits better', 'Cuándo encaja mejor Sharesight'],
    ['Choose Sharesight if you need detailed performance and tax reports, automatic dividend tracking or direct integrations with your brokers', 'Elige Sharesight si necesitas informes detallados de rentabilidad e impuestos, seguimiento automático de dividendos o integraciones directas con tus brókeres'],
    ['When Aurix fits better', 'Cuándo encaja mejor Aurix'],
    ['Choose Aurix if you hold more than 10 positions, want to start free without connecting any account, and care about what really carries the weight across your whole wealth, including crypto, real estate and cash.', 'Elige Aurix si tienes más de 10 posiciones, quieres empezar gratis sin conectar ninguna cuenta y te importa qué pesa de verdad en todo tu patrimonio, cripto, inmuebles y liquidez incluidos.'],
    ['Sharesight, home page', 'Sharesight, página principal'],
    ['Sharesight, Pricing and plan FAQ (prices in USD)', 'Sharesight, precios y preguntas sobre los planes (precios en dólares)'],
  ],
  snowball: [
    ['Snowball Analytics focuses on dividends and performance. Aurix shows what your wealth depends on, free with no asset limit. See when each one fits.', 'Snowball Analytics se centra en dividendos y rentabilidad. Aurix te muestra de qué depende tu patrimonio, gratis y sin límite de activos.'],
    ['Aurix vs Snowball Analytics: Features and Pricing', 'Aurix vs Snowball Analytics: funciones y precios'],
    ['Aurix, wealth intelligence platform', 'Aurix, plataforma de inteligencia patrimonial'],
    ['Dividend analytics, or a clear reading of your whole wealth.', 'Análisis de dividendos o una lectura clara de todo tu patrimonio.'],
    ['Snowball Analytics is a portfolio tracker with a strong focus on dividends and performance: dividend calendar and rating, benchmarking against indices, risk metrics such as the Sharpe ratio, and diversification that looks inside the funds you hold', 'Snowball Analytics es un seguidor de cartera muy centrado en dividendos y rentabilidad: calendario y valoración de dividendos, comparación con índices, métricas de riesgo como el ratio de Sharpe y una diversificación que mira dentro de los fondos que tienes'],
    ['. Its free plan covers 1 portfolio and 10 holdings; paid plans cost $79.99, $149.99 or $249.99 per year, with a 14-day free trial', '. Su plan gratuito cubre 1 cartera y 10 posiciones; los planes de pago cuestan 79,99 $, 149,99 $ o 249,99 $ al año, con 14 días de prueba gratis'],
    ['Aurix looks at the whole picture rather than one income stream. Its free plan has no asset limit and covers stocks, ETFs, funds, crypto, metals, real estate and cash. Intelligence shows', 'Aurix mira el conjunto, no una sola fuente de ingresos. Su plan gratuito no tiene límite de activos y cubre acciones, ETF, fondos, cripto, metales, inmuebles y liquidez. Intelligence te muestra'],
    ['which positions carry the most weight', 'qué posiciones pesan más'],
    [', how your wealth is split and what has changed.', ', cómo se reparte tu patrimonio y qué ha cambiado.'],
    ['Dividends, performance and portfolio analytics', 'Dividendos, rentabilidad y análisis de cartera'],
    ['1 portfolio, 10 holdings', '1 cartera, 10 posiciones'],
    ['Starter $79.99/year; Investor $149.99/year; Expert $249.99/year', 'Starter 79,99 $/año; Investor 149,99 $/año; Expert 249,99 $/año'],
    ['Broker report imports; brokerage linking on paid plans', 'Importación de informes del bróker; conexión con brókeres en los planes de pago'],
    ['Public portfolios and a community hub', 'Carteras públicas y un espacio de comunidad'],
    ['When Snowball Analytics fits better', 'Cuándo encaja mejor Snowball Analytics'],
    ['Choose Snowball Analytics if dividend income is central to your strategy, or you want brokerage syncing, benchmarking and backtests on historical data', 'Elige Snowball Analytics si los dividendos son el centro de tu estrategia o quieres sincronizar tu bróker, compararte con índices y probar estrategias con datos históricos'],
    ['When Aurix fits better', 'Cuándo encaja mejor Aurix'],
    ['Choose Aurix if you want one view of everything you own, from stocks and crypto to metals, real estate and cash, and a clear reading of what it depends on, starting free with no asset limit.', 'Elige Aurix si quieres una sola vista de todo lo que tienes, de las acciones y las cripto a los metales, los inmuebles y la liquidez, y una lectura clara de qué depende, empezando gratis y sin límite de activos.'],
    ['Snowball Analytics, home page', 'Snowball Analytics, página principal'],
    ['Snowball Analytics, Plans &amp; Pricing (prices in USD)', 'Snowball Analytics, planes y precios (precios en dólares)'],
  ],
  empower: [
    ['Empower&#x27;s free dashboard connects your accounts for budgeting and retirement planning. Aurix reads what your wealth depends on, with no connections.', 'El panel gratuito de Empower conecta tus cuentas para presupuestos y jubilación. Aurix te muestra de qué depende tu patrimonio, sin conectar nada.'],
    ['Aurix vs Empower: Wealth Dashboard Comparison', 'Aurix vs Empower: comparativa de paneles de patrimonio'],
    ['Aurix, wealth intelligence platform', 'Aurix, plataforma de inteligencia patrimonial'],
    ['A connected money dashboard, or a clear reading of your wealth.', 'Un panel con todas tus cuentas conectadas o una lectura clara de tu patrimonio.'],
    ['The Empower Personal Dashboard is a free financial dashboard', 'El Empower Personal Dashboard es un panel financiero gratuito'],
    ['. You connect your accounts, from retirement plans and investments to mortgages, loans, bank accounts and credit cards, and it brings together net worth, portfolio analysis, budgeting and cash flow, and retirement planning', '. Conectas tus cuentas, de planes de jubilación e inversiones a hipotecas, préstamos, cuentas bancarias y tarjetas, y reúne patrimonio neto, análisis de cartera, presupuestos y flujo de caja, y planificación de la jubilación'],
    ['. It also offers access to financial professionals', '. También ofrece acceso a profesionales financieros'],
    ['Aurix does not ask you to connect any account. You record your stocks, ETFs, funds, crypto, metals, real estate and cash, and Intelligence shows', 'Aurix no te pide conectar ninguna cuenta. Registras tus acciones, ETF, fondos, cripto, metales, inmuebles y liquidez, e Intelligence te muestra'],
    ['See what your wealth depends on.', 'Mira de qué depende tu patrimonio.'],
    ['what your wealth depends on', 'de qué depende tu patrimonio'],
    [': which positions carry the most weight, how it is split and what has changed. It explains your own data and never tells you what to buy or sell.', ': qué posiciones pesan más, cómo se reparte y qué ha cambiado. Explica tus propios datos y nunca te dice qué comprar ni qué vender.'],
    ['Net worth, budgeting and retirement planning', 'Patrimonio neto, presupuestos y jubilación'],
    ['Free dashboard; advisory services for a fee', 'Panel gratuito; asesoramiento con comisión'],
    ['Budgets, goals and scenarios in Workspace (Premium)', 'Presupuestos, objetivos y escenarios en Workspace (Premium)'],
    ['Budgeting, cash flow and automatic spending categories', 'Presupuestos, flujo de caja y categorías de gasto automáticas'],
    ['No. Explains your data, no buy or sell recommendations', 'No. Explica tus datos, sin recomendaciones de compra o venta'],
    ['Access to financial professionals', 'Acceso a profesionales financieros'],
    ['When Empower fits better', 'Cuándo encaja mejor Empower'],
    ['Choose Empower if you want every account connected automatically, day-to-day spending tracking, retirement planning and the option to talk to financial professionals', 'Elige Empower si quieres todas tus cuentas conectadas automáticamente, seguir el gasto del día a día, planificar la jubilación y poder hablar con profesionales financieros'],
    ['When Aurix fits better', 'Cuándo encaja mejor Aurix'],
    ['Choose Aurix if you prefer not to connect your accounts and want a focused reading of what your investments depend on, from stocks and crypto to metals and real estate.', 'Elige Aurix si prefieres no conectar tus cuentas y quieres una lectura centrada de qué dependen tus inversiones, de las acciones y las cripto a los metales y los inmuebles.'],
    ['Empower, Financial Tools (Personal Dashboard features and FAQ)', 'Empower, Financial Tools (funciones y preguntas del Personal Dashboard)'],
    ['Empower, Net worth', 'Empower, patrimonio neto'],
  ],
};

function hreflang(m) {
  return `<link rel="alternate" hreflang="en" href="${urlEn(m)}">\n<link rel="alternate" hreflang="es" href="${urlEs(m)}">\n<link rel="alternate" hreflang="x-default" href="${urlEn(m)}">`;
}

let faltan = 0;
for (const m of MARCAS) {
  const rutaEn = join(raiz, 'compare', m, 'index.html');
  let en = readFileSync(rutaEn, 'utf8').replace(/\n<link rel="alternate" hreflang="[^"]+" href="[^"]+">/g, '');
  // hreflang en la inglesa (idempotente).
  en = en.replace(/(<link rel="canonical"[^>]*>)/, `$1\n${hreflang(m)}`);
  writeFileSync(rutaEn, en);

  let es = en;
  const sustituir = (a, b) => { if (!es.includes(a)) { console.error(`[${m}] no encuentro: ${a.slice(0, 70)}`); faltan++; } es = es.split(a).join(b); };
  for (const [a, b] of [...PROPIO[m]].sort((x, y) => y[0].length - x[0].length)) sustituir(a, b);
  for (const [a, b] of [...COMUN].sort((x, y) => y[0].length - x[0].length)) if (es.includes(a)) es = es.split(a).join(b);
  es = es
    .replace('<html lang="en">', '<html lang="es">')
    .split(`href="${urlEn(m)}"`).join(`href="${urlEs(m)}"`)
    .split(`content="${urlEn(m)}"`).join(`content="${urlEs(m)}"`)
    .split(`"${urlEn(m)}"`).join(`"${urlEs(m)}"`)
    .replace('og-aurix-v3-en.png', 'og-aurix-v3-es.png').replace('og-aurix-v3-en.png', 'og-aurix-v3-es.png')
    .replace('"inLanguage": "en"', '"inLanguage": "es"').replace(/"dateModified": "[^"]+"/, '"dateModified": "2026-12-28"')
    .split('login.html?lang=en&amp;').join('login.html?lang=es&amp;')
    .split(`utm_content=${m}&amp;`).join(`utm_content=${m}_es&amp;`)
    // hreflang AL FINAL: los reemplazos de URL de arriba también cambian los href de estas etiquetas.
    .replace(/<link rel="alternate" hreflang="en" href="[^"]+">/, `<link rel="alternate" hreflang="en" href="${urlEn(m)}">`)
    .replace(/<link rel="alternate" hreflang="x-default" href="[^"]+">/, `<link rel="alternate" hreflang="x-default" href="${urlEn(m)}">`);
  // Enlaces entre comparativas → versiones en español.
  for (const o of MARCAS) es = es.split(`href="/compare/${o}"`).join(`href="/es/comparar/aurix-vs-${o}/"`);
  const destino = join(raiz, 'es', 'comparar', `aurix-vs-${m}`, 'index.html');
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, es);
}
if (faltan) { console.error(`${faltan} textos sin encontrar`); process.exit(1); }
console.log(`${MARCAS.length} comparativas en español escritas y hreflang en las inglesas.`);

/* ============================================================
   Aurix · portada V3 (A09-03, Marketing, 28-12-2026): anillo, escenario, menú y fondo.
   Un único MODELO (pesos, colores, nombres y frases ES/EN) para cifras, etiquetas y traducciones.
   Cartera financiera ILUSTRATIVA de 10.000 €: sin precios externos ni datos de nadie.
   Impacto = peso (pp) × variación (pp) / 100; saldo = 10.000 × (1 + impacto / 100). Sin redondear antes de calcular.
   El HTML inicial (69 %, Apple +10 %) ya trae el estado de arranque: sin JS la portada se lee igual.
   A11 · V7: el simulador pasa a un desplegable dentro de Intelligence (#demo); su lógica no cambia.
   ============================================================ */
(function () {
  'use strict';
  var BASE = 10000, TOTAL = 69, DROP = 20, MODEL_W = [29, 22, 18];
  var L = document.documentElement.lang === 'en' ? 'en' : 'es';
  var MINUS = '\u2212', NBSP = '\u00a0';
  function num(x) { return Math.abs(x).toLocaleString(L === 'en' ? 'en-GB' : 'es-ES', { maximumFractionDigits: 2, useGrouping: true }); }
  var MODEL = {
    weights: MODEL_W,
    colors: ['#86caff', '#918cff', '#f1cb85'],
    es: {
      name: ['Apple', 'Bitcoin', 'Oro'],
      subj: ['Apple', 'Bitcoin', 'el oro'],        // en la pregunta y el detalle
      subjCap: ['Apple', 'Bitcoin', 'El oro'],
      in: ['en Apple', 'en Bitcoin', 'en oro'],
      what: 'en tres inversiones',
      // Lectura de inversor: no «cuánto pesa» (eso ya lo dice el anillo) sino qué supone ese peso ante una caída.
      insight: 'El ' + TOTAL + NBSP + '% está en tres posiciones. Si' + NBSP + 'Apple cayera un ' + DROP + NBSP + '%, la cartera perdería un ' + num(MODEL_W[0] * DROP / 100) + NBSP + '%.',
      share: function (s, w) { return s + ' pesa el ' + w + NBSP + '% del valor: una caída del ' + DROP + NBSP + '% restaría un ' + num(w * DROP / 100) + NBSP + '% a la cartera.'; },
      // Lecturas que rotan bajo el anillo: todas salen del modelo (pesos × variación), ninguna cifra es inventada.
      reads: function () { var w = MODEL_W; return [
        'El ' + TOTAL + NBSP + '% está en tres posiciones. Si' + NBSP + 'Apple cayera un ' + DROP + NBSP + '%, la cartera perdería un ' + num(w[0] * DROP / 100) + NBSP + '%.',
        'Apple y Bitcoin suman el ' + (w[0] + w[1]) + NBSP + '%: si ambos cayeran un ' + DROP + NBSP + '%, la cartera perdería un ' + num((w[0] + w[1]) * DROP / 100) + NBSP + '%.',
        'Bitcoin pesa el ' + w[1] + NBSP + '%: una caída del 30' + NBSP + '% restaría un ' + num(w[1] * 30 / 100) + NBSP + '% a la cartera.',
        'Si el oro subiera un 10' + NBSP + '% y lo demás no se moviera, la cartera ganaría un ' + num(w[2] * 10 / 100) + NBSP + '%.',
        'La liquidez también cuenta: Aurix separa lo disponible de lo invertido.'
      ]; },
      q: function (s, p) { return p === 0 ? ['¿Y si', s, 'no cambiara?'] : ['¿Y si', s, (p > 0 ? 'subiera' : 'bajara') + ' un ' + Math.abs(p) + ' %?']; },
      effect: function (p, v) { return 'Una cartera de ' + money(BASE) + (p === 0 ? ' mantendría su valor.' : ' ' + (v > 0 ? 'subiría' : 'bajaría') + ' a ' + money(BASE * (1 + v / 100)) + '.'); },
      detail: function (i, w) { return (i === 2 ? 'Peso del oro' : 'Peso de ' + MODEL.es.name[i]) + ' · ' + w + ' %'; },
      status: function (s, p, v) { return p === 0 ? 'Si ' + s + ' no cambia, la cartera se queda en ' + money(BASE) + '.' : 'Si ' + s + ' ' + (p > 0 ? 'sube' : 'baja') + ' un ' + Math.abs(p) + ' %, la cartera varía ' + pct(v) + ' y queda en ' + money(BASE * (1 + v / 100)) + '.'; }
    },
    en: {
      name: ['Apple', 'Bitcoin', 'Gold'],
      subj: ['Apple', 'Bitcoin', 'gold'],
      subjCap: ['Apple', 'Bitcoin', 'Gold'],
      in: ['in Apple', 'in Bitcoin', 'in gold'],
      what: 'in three investments',
      insight: TOTAL + '% sits in three positions. If' + NBSP + 'Apple fell ' + DROP + '%, the portfolio would lose ' + num(MODEL_W[0] * DROP / 100) + '%.',
      share: function (s, w) { return s + ' is ' + w + '% of the value: a ' + DROP + '% drop would take ' + num(w * DROP / 100) + '% off the portfolio.'; },
      reads: function () { var w = MODEL_W; return [
        TOTAL + '% sits in three positions. If' + NBSP + 'Apple fell ' + DROP + '%, the portfolio would lose ' + num(w[0] * DROP / 100) + '%.',
        'Apple and Bitcoin add up to ' + (w[0] + w[1]) + '%. If both fell ' + DROP + '% at once, the portfolio would lose ' + num((w[0] + w[1]) * DROP / 100) + '%.',
        'Bitcoin is ' + w[1] + '%: a 30% drop would take ' + num(w[1] * 30 / 100) + '% off the whole portfolio.',
        'If gold rose 10% and nothing else moved, the portfolio would gain ' + num(w[2] * 10 / 100) + '%.',
        'Cash counts too: Aurix keeps money you can use apart from money that is invested.'
      ]; },
      q: function (s, p) { return p === 0 ? ['What if', s, 'stayed flat?'] : ['What if', s, (p > 0 ? 'rose' : 'fell') + ' by ' + Math.abs(p) + '%?']; },
      effect: function (p, v) { return 'A ' + money(BASE) + ' portfolio would ' + (p === 0 ? 'keep its value.' : (v > 0 ? 'rise' : 'fall') + ' to ' + money(BASE * (1 + v / 100)) + '.'); },
      detail: function (i, w) { return MODEL.en.name[i] + ' weight · ' + w + '%'; },
      status: function (s, p, v) { return p === 0 ? 'If ' + s + ' stays flat, the portfolio stays at ' + money(BASE) + '.' : 'If ' + s + ' ' + (p > 0 ? 'rises' : 'falls') + ' by ' + Math.abs(p) + '%, the portfolio changes ' + pct(v) + ' to ' + money(BASE * (1 + v / 100)) + '.'; }
    }
  };
  var T = MODEL[L];
  // Formatos por idioma: «2,9 %» y «10.290 €» en español; «2.9%» y «€10,290» en inglés. Cero sin signo.
  function pct(x) { var s = x > 0 ? '+' : x < 0 ? MINUS : ''; return s + num(x) + (L === 'en' ? '%' : NBSP + '%'); }
  function money(x) {
    var n = Math.round(x).toLocaleString(L === 'en' ? 'en-GB' : 'de-DE', { maximumFractionDigits: 0 });
    return L === 'en' ? '€' + n : n + NBSP + '€';
  }
  // Modelo puro (lo usan también las pruebas): impacto en puntos y saldo en euros.
  function scenario(i, p) { var v = MODEL.weights[i] * p / 100; return { impact: v, balance: BASE * (1 + v / 100) }; }
  window.AurixV3 = { MODEL: MODEL, scenario: scenario, pct: pct, money: money };

  var $ = function (s) { return document.querySelector(s); };
  var slider = $('#slider'), legend = $('#legend'), tabs = $('#tabs');
  if (!slider || !legend || !tabs) return;
  var cur = 0, sel = -1, READS = T.reads(), readIdx = 0;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Marcas decorativas del anillo (el HTML trae ya los tres arcos).
  var ticks = '';
  for (var k = 0; k < 180; k++) ticks += '<path d="M250 45V' + (k % 5 ? 51 : 57) + '" stroke="' + (k < 124 ? '#9ae2ff99' : '#a0b7df40') + '" stroke-width="' + (k % 5 ? 1 : 2) + '" transform="rotate(' + 2 * k + ' 250 250)"/>';
  // Decoración no esencial: cuando el navegador queda libre, para no retrasar el primer pintado ni el toque.
  var idle = window.requestIdleCallback ? function (fn) { requestIdleCallback(fn, { timeout: 1200 }); } : function (fn) { setTimeout(fn, 200); };
  var tg = $('#ticks'); if (tg) idle(function () { tg.innerHTML = ticks; });

  var statusTimer = 0;
  function render(fromUser) {
    var p = +slider.value, w = MODEL.weights[cur], v = p * w / 100;
    $('#share').innerHTML = (sel < 0 ? TOTAL : MODEL.weights[sel]) + '<i>' + (L === 'en' ? '%' : NBSP + '%') + '</i>';
    $('#what').textContent = sel < 0 ? T.what : T.in[sel];
    var info = sel < 0 ? READS[readIdx] : T.share(T.subjCap[sel], MODEL.weights[sel]);
    if ($('#insight').textContent !== info) $('#insight').textContent = info;
    for (var i = 0; i < 3; i++) {
      legend.children[i].setAttribute('aria-pressed', String(i === sel));
      tabs.children[i].setAttribute('aria-pressed', String(i === cur));
      $('#arcs').children[i].style.opacity = (sel < 0 || sel === i) ? 1 : 0.15;
    }
    var q = T.q(T.subj[cur], p);
    $('#scnA').textContent = q[0]; $('#asset').textContent = q[1]; $('#scnB').textContent = q[2];
    $('#effect').textContent = T.effect(p, v);
    $('#delta').textContent = pct(p);
    var n = $('#number'); n.textContent = pct(v);
    n.classList.toggle('neg', v < 0); n.classList.toggle('zero', v === 0);
    $('#detail').textContent = T.detail(cur, w);
    var f = $('#fill'); f.style.left = (50 + Math.min(0, v * 5)) + '%'; f.style.width = Math.abs(v * 5) + '%'; f.classList.toggle('neg', v < 0);
    slider.setAttribute('aria-valuetext', pct(p));
    // Resumen para lectores de pantalla: uno, cuando la persona deja de mover el control.
    if (fromUser) { clearTimeout(statusTimer); statusTimer = setTimeout(function () { $('#scnStatus').textContent = T.status(T.subj[cur], p, v); }, 450); }
  }
  function pulse() {
    if (reduce || !Element.prototype.animate) return;
    [$('#share'), $('#insight')].forEach(function (el) { el.animate([{ opacity: 0.55, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'ease-out' }); });
  }
  // Anillo: una pulsación destaca y sincroniza el escenario; otra en la misma etiqueta vuelve al 69 %
  // y deja el último activo en el simulador. Pestañas: cambian el activo y el anillo, sin desplazar.
  legend.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-i]'); if (!b) return;
    var i = +b.getAttribute('data-i');
    if (sel === i) sel = -1; else { sel = i; cur = i; }
    render(true); pulse();
  });
  tabs.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-i]'); if (!b) return;
    cur = sel = +b.getAttribute('data-i');
    render(true); pulse();
  });
  slider.addEventListener('input', function () { render(true); });
  render(false);

  // Lecturas rotativas: cada 6 s, fundido de 600 ms con un resplandor muy sutil. Se paran mientras la persona mira el
  // anillo (ratón o foco dentro), si elige un activo (se queda su lectura), con la pestaña oculta o con movimiento
  // reducido. La rotación no se anuncia a los lectores de pantalla; un cambio pedido por la persona, sí.
  var ins = $('#insight'), dial = document.querySelector('.dial'), hold = false, rotTimer = 0;
  ins.setAttribute('aria-live', 'off');
  function next() {
    if (hold || sel >= 0 || document.hidden) return;
    ins.classList.add('fade');
    setTimeout(function () { readIdx = (readIdx + 1) % READS.length; ins.textContent = READS[readIdx]; ins.classList.remove('fade'); ins.classList.add('glow'); setTimeout(function () { ins.classList.remove('glow'); }, 1400); }, 600);
  }
  if (!reduce && READS.length > 1) {
    rotTimer = setInterval(next, 6000);
    if (dial) {
      dial.addEventListener('mouseenter', function () { hold = true; }); dial.addEventListener('mouseleave', function () { hold = false; });
      dial.addEventListener('focusin', function () { hold = true; }); dial.addEventListener('focusout', function () { hold = false; });
    }
  }
  legend.addEventListener('click', function () { ins.setAttribute('aria-live', 'polite'); setTimeout(function () { ins.setAttribute('aria-live', 'off'); }, 1500); }, true);

  // Menú móvil: botón nativo, Escape cierra y devuelve el foco, se cierra al elegir un enlace o pulsar fuera.
  var menu = $('#menu'), nav = $('#nav');
  function toggle(show) { menu.setAttribute('aria-expanded', String(show)); nav.classList.toggle('open', show); }
  if (menu && nav) {
    menu.addEventListener('click', function () { toggle(!nav.classList.contains('open')); });
    document.addEventListener('click', function (e) { if (nav.classList.contains('open') && !menu.contains(e.target) && !nav.contains(e.target)) toggle(false); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) toggle(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { toggle(false); menu.focus(); } });
  }

  // A11 · V7 · El simulador vive en un desplegable (#demo). «Probar un escenario», un enlace antiguo con #demo o la URL con
  // ese ancla lo abren en un solo gesto y con el activo que la persona eligió en el anillo. Elegir un activo no desplaza.
  var scn = $('#demo');
  if (scn && scn.tagName === 'DETAILS') {
    var abrir = function (mover) {
      scn.open = true;
      if (mover) scn.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    };
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href="#demo"]'); if (!a) return;
      e.preventDefault();
      if (location.hash !== '#demo') history.pushState(null, '', '#demo');
      abrir(true);
    });
    if (location.hash === '#demo') abrir(true);
    window.addEventListener('hashchange', function () { if (location.hash === '#demo') abrir(true); });
  }
  // Animación al entrar en pantalla: el contenido ya está visible; la clase sólo dispara un trazo o un brillo breve.
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('on'); io.unobserve(en.target); } }); }, { threshold: 0.18 });
    document.querySelectorAll('section.v7').forEach(function (el) { io.observe(el); });
  }

  // Fondo de ondas: se pinta una vez y solo se repinta si cambia el ANCHO (la barra del navegador móvil cambia el
  // alto al hacer scroll y no debe repintarlo). Resolución limitada a 1,5× para no cargar el móvil.
  var c = $('#waves');
  if (c && c.getContext) {
    var ctx = c.getContext('2d'), lastW = 0, task = 0;
    var paint = function () {
      var W = c.clientWidth, H = c.clientHeight; if (!W || !H || W === lastW) return; lastW = W;
      // En pantallas pequeñas basta 1× y menos líneas: mismo dibujo, un tercio del trabajo.
      var small = W < 600, r = small ? 1 : Math.min(1.5, window.devicePixelRatio || 1), lines = small ? 40 : 65;
      c.width = W * r; c.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0);
      for (var n = 0; n < lines; n++) {
        ctx.beginPath();
        for (var x = 0; x <= W; x += 3) { var t = x / W; ctx.lineTo(x, H * (0.64 + 0.16 * Math.sin(6 * t + n * 0.01) + 0.084 * Math.sin(12 * t + n * 0.02) + 0.13 * (n / (lines - 1) - 0.5))); }
        ctx.lineWidth = 0.6; ctx.strokeStyle = 'rgba(95,165,255,' + (0.085 + 0.08 * Math.sin(n * 64 / (lines - 1) / 12)) + ')'; ctx.stroke();
      }
    };
    idle(paint);
    window.addEventListener('resize', function () { cancelAnimationFrame(task); task = requestAnimationFrame(paint); });
  }
})();

// Aurix Founders · cartel dentro de la app.
// Diseño y textos: Marketing (docs/founders/prototipo.html, pantallas «welcome» y «founders»). Aquí sólo se conecta:
//   · el estado y la invitación vienen del SERVIDOR (public.aurix_founders_offer_state / _offer_open);
//   · el reloj usa services/promo-countdown.js (hora del servidor, nunca la del dispositivo);
//   · «Consíguelo ya» retiene la plaza (public.aurix_founders_hold) y abre el pago normal de Aurix.
// INTERRUPTOR: apagado. Se enciende con window.AURIX_FOUNDERS_UI = true (decisión de Rubén al abrir la tanda),
// o, sólo para pruebas internas, con localStorage.aurix_founders_ui = '1'.
(function () {
  'use strict';
  var on = function () {
    if (window.AURIX_FOUNDERS_UI === true) return true;
    try { return localStorage.getItem('aurix_founders_ui') === '1'; } catch (e) { return false; }
  };
  if (!on()) return;

  var EN = function () { try { return typeof lang !== 'undefined' && lang === 'en'; } catch (e) { return false; } };
  var T = {
    es: {
      gift: 'Tu regalo de bienvenida', days: 'días gratis', premium: 'Aurix Premium completo',
      premiumSub: 'Entiende qué mueve tu cartera y planifica tus objetivos.', annual: 'Anual', monthly: 'Mensual',
      today: '0 € hoy', thenY: 'luego 69,99 €/año', thenM: 'luego 7,99 €/mes', want: 'Quiero mis 30 días gratis', notNow: 'Ahora no',
      congrats: 'Enhorabuena · Eres de los 20 primeros', gift2: 'Te regalamos la Academia Aurix', inCourses: 'en cursos', all: 'Todos', allCourses: 'los cursos',
      p1: 'Todos los cursos', p1s: 'Eliges el primero con tu primer pago',
      p2: 'Comunidad Aurix', p2s: 'Aprende con quienes invierten como tú',
      p3: 'Siempre de los primeros', p3s: 'Acceso anticipado a nuevas funciones, productos y promociones de Aurix',
      seat: function (n, c) { return 'Plaza ' + n + ' de ' + c; }, only: function (c) { return 'Solo ' + c + ' plazas de fundador'; },
      ends: 'Tu oferta termina en', h: 'horas', m: 'min', s: 'seg', gone: 'Cuando llegue a cero, esta oferta desaparece para siempre.',
      cta: 'Quiero mi plaza', terms: 'Condiciones',
      p1sTrial: 'Empieza ahora con el primero',
      termsTxt: function (d, p, trial) { return 'Prueba de 30 días: hoy 0 €. Desde el ' + d + ', ' + p + ' con renovación automática; si cancelas antes, no se cobra. ' +
        (trial ? 'Durante la prueba eliges un curso de iniciación completo. Con tu primer pago eliges el segundo; después, uno cada semana: el último se habilita 56 días después de pagar. '
               : 'Con tu primer pago eliges tu primer curso, y otro al día siguiente. Después, uno cada semana: el último se habilita 57 días después de pagar. Durante la prueba, la Academia aún no se abre. ') + 'La plaza y la academia se mantienen mientras sigas en Premium, también si cambias de plan; si cancelas, al terminar el periodo pagado se pierden y conservas progreso, notas y certificados. Si falla un cobro, tienes 48 horas para resolverlo.'; },
      expT: 'Tu invitación ha caducado', expS: 'Aurix Premium sigue disponible, y los cursos se pueden comprar por separado.',
      fullT: 'Las plazas de esta tanda ya tienen dueño', fullS: 'Aurix Premium sigue incluyendo Intelligence y Workspace, y los cursos se pueden comprar por separado.',
      cont: 'Continuar', pill: 'Tu plaza de fundador te espera', door: 'Aurix Founders · Tienes un regalo esperándote', see: 'Ver', close: 'Cerrar', err: 'No hemos podido comprobar tu plaza. Inténtalo de nuevo.',
      py: '69,99 €/año', pm: '7,99 €/mes', loc: 'es-ES'
    },
    en: {
      gift: 'Your welcome gift', days: 'days free', premium: 'Full Aurix Premium',
      premiumSub: 'Understand what moves your portfolio and plan your goals.', annual: 'Annual', monthly: 'Monthly',
      today: '€0 today', thenY: 'then €69.99/year', thenM: 'then €7.99/month', want: 'Get my 30 free days', notNow: 'Not now',
      congrats: 'Congratulations · You\'re one of the first 20', gift2: 'Aurix Academy is on us', inCourses: 'in courses', all: 'All', allCourses: 'courses',
      p1: 'Every course', p1s: 'Pick your first one with your first payment',
      p2: 'Aurix Community', p2s: 'Learn alongside people who invest like you',
      p3: 'Always first in line', p3s: 'Early access to new Aurix features, products and offers',
      seat: function (n, c) { return 'Seat ' + n + ' of ' + c; }, only: function (c) { return 'Only ' + c + ' founder seats'; },
      ends: 'Your offer ends in', h: 'hours', m: 'min', s: 'sec', gone: 'When it reaches zero, this offer is gone for good.',
      cta: 'Claim my spot', terms: 'Terms',
      p1sTrial: 'Start your first one now',
      termsTxt: function (d, p, trial) { return '30-day trial: €0 today. From ' + d + ', ' + p + ' with automatic renewal; cancel before then and you are not charged. ' +
        (trial ? 'During the trial you choose one full beginner course. With your first payment you choose the second; then one a week: the last unlocks 56 days after paying. '
               : 'With your first payment you choose your first course, and another the next day. Then one a week: the last unlocks 57 days after paying. Academy does not open during the trial. ') + 'Your seat and the academy stay while you remain on Premium, including if you change plan; if you cancel, they end with the paid period and you keep your progress, notes and certificates. If a payment fails, you have 48 hours to fix it.'; },
      expT: 'Your invitation has expired', expS: 'Aurix Premium is still available, and courses can be bought separately.',
      fullT: 'This round’s seats are taken', fullS: 'Aurix Premium still includes Intelligence and Workspace, and courses can be bought separately.',
      cont: 'Continue', pill: 'Your founder seat is waiting', door: 'Aurix Founders · A gift is waiting for you', see: 'View', close: 'Close', err: 'We could not check your seat. Please try again.',
      py: '€69.99/year', pm: '€7.99/month', loc: 'en-GB'
    }
  };
  var L = function () { return EN() ? T.en : T.es; };
  var COURSES_EN = { basico: 'Crypto basics', inversion: 'Start investing', riesgo: 'Risk management', psicologia: 'Investor psychology',
    fiscalidad: 'Taxes for investors', fundamental: 'Fundamental analysis', tecnico: 'Technical analysis', metodo: 'The methodical investor',
    avanzado: 'Advanced crypto', finanzas: 'Personal finance' };

  var S = { annual: true, state: null, cd: null, root: null, pill: null, dismissed: false, busy: false };
  try { S.dismissed = sessionStorage.getItem('aurix_founders_dismissed') === '1'; } catch (e) {}

  var client = function () { try { return typeof supabaseClient !== 'undefined' ? supabaseClient : null; } catch (e) { return null; } };
  var rpc = function (fn, args) {
    var c = client(); if (!c) return Promise.reject(new Error('no_client'));
    return c.rpc(fn, args || {}).then(function (r) { if (r.error) throw r.error; return r.data; });
  };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); };
  var btn = function (a, label, cls) { return '<button type="button" class="' + (cls || 'quiet') + '" data-a="' + a + '">' + esc(label) + '</button>'; };
  var trialEnd = function () {
    var days = 30; try { if (typeof _pwTrialDays === 'function') { var d = Number(_pwTrialDays()); if (d > 0) days = d; } } catch (e) {}
    return new Intl.DateTimeFormat(L().loc, { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long' }).format(new Date(Date.now() + days * 86400000));
  };
  var star = '<svg class="pic" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="afoS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3d6"/><stop offset=".6" stop-color="#e2bd78"/><stop offset="1" stop-color="#b8893f"/></linearGradient></defs><path d="M12 2.5c.5 4.6 2.4 6.9 9.5 9.5-7.1 2.6-9 4.9-9.5 9.5-.5-4.6-2.4-6.9-9.5-9.5 7.1-2.6 9-4.9 9.5-9.5Z" fill="url(#afoS)"/></svg>';
  // Curso de regalo en la prueba (decisión de Rubén, 23-12): lo confirma el servidor (state.trialCourse) o el
  // interruptor del lanzamiento. Cambia sólo los textos; el calendario lo aplica el servidor.
  // El último valor que dijo el servidor manda (offer_state y offer_open lo devuelven); el interruptor es sólo respaldo.
  var trialCourse = function () { return typeof S.trial === 'boolean' ? S.trial : window.AURIX_FOUNDERS_TRIAL_COURSE === true; };
  var keep = function (s) { if (s && typeof s.trialCourse === 'boolean') S.trial = s.trialCourse; return s; };
  var catalog = function () { var F = window.AurixFounders; return F ? F.CATALOG : []; };
  var headline = function () { var F = window.AurixFounders; return F ? F.offerHeadline() : { key: 'access' }; };
  var clock = function (ms) {
    var x = (window.AurixPromoCountdown ? window.AurixPromoCountdown.parts(ms || 0) : ['--', '--', '--']), l = L();
    return '<div class="cd-units" aria-hidden="true"><div><b data-cd="0">' + x[0] + '</b><span>' + l.h + '</span></div><i>:</i><div><b data-cd="1">' + x[1] + '</b><span>' + l.m + '</span></div><i>:</i><div><b data-cd="2">' + x[2] + '</b><span>' + l.s + '</span></div></div>';
  };

  var SCREENS = {
    welcome: function () { var l = L();
      return '<div class="center"><span class="eyebrow">' + l.gift + '</span><div class="seal"><b>30</b><span>' + l.days + '</span></div>' +
        '<h1>' + l.premium + '</h1><p class="sub">' + l.premiumSub + '</p></div>' +
        '<div class="plans compact" role="group" aria-label="Plan">' +
          '<button type="button" class="plan" data-a="annual" aria-pressed="' + S.annual + '">' + l.annual + '<b>' + l.today + '</b><span>' + l.thenY + '</span></button>' +
          '<button type="button" class="plan" data-a="monthly" aria-pressed="' + !S.annual + '">' + l.monthly + '<b>' + l.today + '</b><span>' + l.thenM + '</span></button>' +
        '</div>' + btn('reveal', l.want, 'cta') + btn('close', l.notNow);
    },
    founders: function () { var l = L(), st = S.state || {}, h = headline();
      var n = st.seatNumber, cap = st.capacity || 20;
      var seal = h.key === 'value' ? '<b aria-label="+700 €">+700 €</b><span>' + l.inCourses + '</span>' : '<b>' + l.all + '</b><span>' + l.allCourses + '</span>';
      var bar = n ? '<div class="seats" data-n="' + n + '" style="--n:' + n + '"><div class="seats-head"><b>' + l.seat(n, cap) + '</b></div><div class="seats-bar" aria-hidden="true">' +
        Array.apply(null, Array(cap)).map(function (_, i) { return '<i style="--i:' + i + '" class="' + (i < n - 1 ? 'taken' : i === n - 1 ? 'yours' : '') + '"></i>'; }).join('') + '</div></div>' : '';
      var rem = S.cd ? S.cd.current().remaining : (st.inviteMinutes || 900) * 60000;
      // Cartel horizontal (Rubén 30-12, textos de Marketing): a la izquierda el IMPACTO (etiqueta, título,
      // +700 € y tres beneficios), a la derecha la ACCIÓN (plaza, cuenta atrás, botón). En móvil, uno sobre otro.
      // Fuera la lista de los 10 cursos, la insignia y «desaparece para siempre»: alargaban el cartel hasta el scroll.
      return '<div class="afo-impact"><div class="center"><span class="eyebrow">' + l.congrats.split(' · ').map(function (s) { return '<span class="eb">' + s + '</span>'; }).join('<span class="eb-sep" aria-hidden="true"> · </span>') + '</span><h1>' + l.gift2 + '</h1><div class="seal">' + seal + '</div></div>' +
        '<ul class="perks3"><li>' + star + '<span><b>' + l.p1 + '</b>' + (trialCourse() ? l.p1sTrial : l.p1s) + '</span></li><li>' + star + '<span><b>' + l.p2 + '</b>' + l.p2s + '</span></li><li>' + star + '<span><b>' + l.p3 + '</b>' + l.p3s + '</span></li></ul>' +
        '</div><div class="afo-action">' +
        '<section class="urgency">' + bar + '<div class="countdown" role="timer"><div class="cd-head">' + l.ends + '</div>' + clock(rem) + '</div></section>' +
        btn('accept', l.cta, 'cta') + btn('close', l.notNow) +
        '<details class="terms"><summary>' + l.terms + '</summary><p>' + l.termsTxt(trialEnd(), S.annual ? l.py : l.pm, trialCourse()) + '</p></details></div>';
    },
    expired: function () { var l = L(); return '<div class="center"><span class="eyebrow">Aurix Founders</span><h1>' + l.expT + '</h1><p class="sub">' + l.expS + '</p></div>' + btn('plain', l.cont, 'cta') + btn('close', l.notNow); },
    full: function () { var l = L(); return '<div class="center"><span class="eyebrow">Aurix Founders</span><h1>' + l.fullT + '</h1><p class="sub">' + l.fullS + '</p></div>' + btn('plain', l.cont, 'cta') + btn('close', l.notNow); }
  };

  function mount() {
    if (S.root) return S.root;
    var st = document.createElement('style'); st.textContent = `.afo{--elev-0: #040507; --card-top: #0f1830; --card-mid: #0a1020; --card-low: #080c18;
    --blue: #4A82F0; --blue-fill: #356CDA; --blue-soft: #8fb3ff; --gold: 222,190,130;
    --text-bright: #fff; --text: #e8ecf4; --text-2: #b8bfcc; --text-3: #9097a6;
    --line: rgba(125,165,255,0.34); --cell: #070b16; --ok: #6fd6a0; --warn: #f3c26b;}
.afo, .afo *{box-sizing: border-box;}
.afo{margin: 0; min-height: 100vh; background: var(--elev-0); color: var(--text);
         font: 15px/1.5 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif;}
.afo .card{position: relative; width: min(440px, 100%); display: flex; flex-direction: column; gap: 14px; padding: 22px 22px 16px;
          border-radius: 22px; border: 1px solid var(--line); box-shadow: 0 30px 80px -20px rgba(0,0,0,.7);
          background: radial-gradient(90% 46% at 50% 0%, rgba(77,141,255,.28), transparent 70%),
                      linear-gradient(180deg, var(--card-top) 0%, var(--card-mid) 46%, var(--card-low) 100%);}
.afo .card.is-founders{border-color: rgba(var(--gold), .42);
          background: radial-gradient(90% 40% at 50% 0%, rgba(var(--gold), .16), transparent 70%),
                      radial-gradient(80% 50% at 50% 10%, rgba(77,141,255,.20), transparent 70%),
                      linear-gradient(180deg, var(--card-top) 0%, var(--card-mid) 46%, var(--card-low) 100%);}
.afo .card.reveal{animation: afo-reveal 260ms cubic-bezier(.22,1,.36,1);}
@keyframes afo-reveal{ from { opacity: .35; transform: translateY(6px) scale(.985); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce){.afo .card.reveal{animation: none;}}
.afo .brand{display: flex; align-items: center; gap: 10px;}
.afo .brand svg{width: 30px; height: 30px; border-radius: 8px;}
.afo .eyebrow{align-self: flex-start; font-size: 12px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase;
             color: var(--blue-soft); background: rgba(77,141,255,.12); border: 1px solid rgba(110,150,230,.3); padding: 4px 10px; border-radius: 999px;}
.afo .is-founders .eyebrow{color: rgb(var(--gold)); background: rgba(var(--gold), .10); border-color: rgba(var(--gold), .34); letter-spacing: .08em; border-radius: 10px;}
.afo h1{margin: 0; font-size: 28px; line-height: 1.15; font-weight: 800; letter-spacing: -.01em; color: var(--text-bright); text-wrap: balance;}
.afo p, .afo li{text-wrap: pretty;}
.afo h2{margin: 0; font-size: 18px; line-height: 1.3; font-weight: 750; color: var(--text-bright);}
.afo p{margin: 0; color: var(--text-2);}
.afo .lead{font-size: 16px; color: var(--text);}
.afo .plans{display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px;}
.afo .plan{text-align: left; font: inherit; color: var(--text); cursor: pointer; padding: 12px 14px; border-radius: 14px;
          background: var(--cell); border: 1px solid #2B3140; min-height: 44px;}
.afo .plan[aria-pressed="true"]{border-color: var(--blue); box-shadow: inset 0 0 0 1px var(--blue);}
.afo .plan b{display: block; font-size: 20px; color: var(--text-bright);}
.afo .plan span{font-size: 13px; color: var(--text-2);}
.afo .conds{list-style: none; margin: 0; padding: 0; display: grid; gap: 9px;}
.afo .conds li{position: relative; padding-left: 24px; font-size: 14.5px; line-height: 1.45; color: var(--text);}
.afo .conds li::before{content: ''; position: absolute; left: 3px; top: 6px; width: 11px; height: 6px; border-left: 2px solid #6ea0ff; border-bottom: 2px solid #6ea0ff; transform: rotate(-45deg);}
.afo .is-founders .conds li::before{border-color: rgb(var(--gold));}
.afo .box{padding: 12px 14px; border-radius: 14px; background: rgba(77,141,255,.06); border: 1px solid rgba(110,150,230,.18);}
.afo .box.warn{background: rgba(243,194,107,.08); border-color: rgba(243,194,107,.35);}
.afo .box.warn b{color: var(--warn);}
.afo .courses{display: grid; gap: 8px;}
.afo .course{display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 11px 13px; border-radius: 12px;
            background: var(--cell); border: 1px solid #222a3b; font-size: 14.5px;}
.afo .course small{display: block; color: var(--text-3); font-size: 12.5px;}
.afo .course .tag{flex: none; font-size: 12px; font-weight: 700; color: var(--blue-soft);}
.afo .course .tag.open{color: var(--ok);}
.afo .course button{flex: none;}
.afo .cta{min-height: 50px; border-radius: 14px; border: 1px solid rgba(138,166,255,.35); cursor: pointer; font: inherit; font-size: 16px; font-weight: 750;
         color: #fff; background: var(--blue-fill); box-shadow: 0 10px 30px -10px rgba(53,108,218,.7); width: 100%;}
.afo .is-founders .cta{color: #15130d; border-color: rgba(var(--gold), .6); background: linear-gradient(110deg, #f0d9a6, #d9b475); box-shadow: 0 10px 30px -12px rgba(var(--gold), .55);}
.afo .cta[disabled]{opacity: .5; cursor: not-allowed;}
.afo .quiet{min-height: 44px; border: 0; background: transparent; cursor: pointer; font: inherit; font-size: 14.5px; font-weight: 600; color: var(--text-2);}
.afo .mini{min-height: 36px; padding: 6px 12px; border-radius: 10px; border: 1px solid rgba(110,150,230,.4); background: rgba(77,141,255,.12);
          color: var(--text-bright); font: inherit; font-size: 13.5px; font-weight: 650; cursor: pointer;}
.afo .row{display: flex; gap: 8px; justify-content: center; flex-wrap: wrap;}
.afo .legal{margin: 0; font-size: 12px; line-height: 1.45; text-align: center; color: var(--text-3);}
.afo details summary{cursor: pointer; color: var(--blue-soft); font-weight: 600; min-height: 32px;}
.afo details[open] summary{margin-bottom: 8px;}
.afo .check{display: flex; gap: 10px; align-items: flex-start; font-size: 13.5px; color: var(--text);}
.afo .check input{width: 20px; height: 20px; margin-top: 1px; flex: none;}
.afo button:focus-visible, .afo summary:focus-visible, .afo select:focus-visible, .afo input:focus-visible{outline: 2px solid rgba(77,141,255,.95); outline-offset: 2px;}
.afo .flag{font-size: 12px; color: var(--warn);}
@media (max-width: 420px){.afo h1{font-size: 25px;}
.afo .card{padding: 20px 16px 14px;}}
.afo .center{display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8px;}
.afo .card .eyebrow{align-self: center; color: rgb(var(--gold)); background: rgba(var(--gold), .10); border-color: rgba(var(--gold), .38);}
.afo .seal{display: flex; align-items: baseline; justify-content: center; gap: 8px; padding: 8px 22px 10px; border-radius: 20px;
          background: linear-gradient(180deg, rgba(var(--gold), .16), rgba(var(--gold), .04)); border: 1px solid rgba(var(--gold), .48);
          box-shadow: inset 0 1px 0 rgba(255,240,210,.10), 0 16px 44px -18px rgba(var(--gold), .55);}
.afo .seal b{font-size: 54px; line-height: 1; font-weight: 850; letter-spacing: -.03em; font-variant-numeric: tabular-nums;
            background: linear-gradient(180deg, #fff3d6 0%, #e6c480 55%, #c99a4a 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
            filter: drop-shadow(0 6px 18px rgba(230,196,128,.35));}
.afo .seal span{font-size: 15px; font-weight: 750; letter-spacing: .04em; text-transform: uppercase; color: rgb(var(--gold));}
.afo .card h1{text-align: center;}
.afo .sub{text-align: center; color: #c9d6f2; font-weight: 600;}
.afo .plans.compact .plan{text-align: center; padding: 10px;}
.afo .plans.compact .plan b{font-size: 16px;}
.afo .grid9{display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px;}
.afo .tile{display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: 64px; padding: 8px 6px;
          border-radius: 12px; background: var(--cell); border: 1px solid rgba(var(--gold), .22); text-align: center;
          font-size: 12.5px; font-weight: 650; line-height: 1.2; color: var(--text-bright);}
.afo .tile i{width: 18px; height: 18px; border-radius: 6px; transform: rotate(45deg) scale(.8);
            background: linear-gradient(145deg, rgba(var(--gold), .9), rgba(var(--gold), .25)); box-shadow: 0 0 12px rgba(var(--gold), .35);}
.afo .chips{display: flex; flex-wrap: wrap; justify-content: center; gap: 6px;}
.afo .chips span{font-size: 12.5px; font-weight: 650; color: #d8e2f6; padding: 4px 10px; border-radius: 999px;
                background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.10);}
.afo .pick{display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px;}
.afo .pick button{min-height: 96px; border-radius: 16px; cursor: pointer; font: inherit; font-size: 15px; font-weight: 750; color: #fff;
                 background: linear-gradient(180deg, rgba(var(--gold), .14), rgba(var(--gold), .03)); border: 1px solid rgba(var(--gold), .45);}
.afo .pick button small{display: block; margin-top: 4px; font-size: 12px; font-weight: 600; color: var(--text-2);}
.afo .summary{list-style: none; margin: 0; padding: 12px 14px; display: grid; gap: 10px; border-radius: 14px;
             background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.08);}
.afo .summary li{display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 10px; font-size: 14px; line-height: 1.4; color: var(--text);}
.afo .summary li b{color: rgb(var(--gold)); font-size: 13px;}
.afo .seal{flex-direction: column; align-items: center; gap: 2px; padding: 10px 26px 12px;}
.afo .seal b{white-space: nowrap; font-size: clamp(46px, 15vw, 60px);}
.afo .card .eyebrow{letter-spacing: .06em; white-space: nowrap; font-size: 12px; text-align: center;}
@media (max-width: 440px){.afo .card .eyebrow{white-space: normal; line-height: 1.4; padding-top: 6px; padding-bottom: 6px;} .afo .card .eyebrow .eb{display: block;} .afo .card .eyebrow .eb-sep{display: none;}}
.afo .countdown{display: flex; align-items: center; justify-content: center; gap: 10px; padding: 10px 14px; border-radius: 14px;
               background: rgba(var(--gold), .07); border: 1px solid rgba(var(--gold), .30);}
.afo .countdown span{font-size: 13.5px; font-weight: 650; color: #d8e2f6;}
.afo .countdown b{font-size: 22px; font-weight: 800; letter-spacing: .02em; color: rgb(var(--gold)); font-variant-numeric: tabular-nums;}
.afo .card{gap: 16px; padding: 24px 22px 18px;}
.afo .card > .center{gap: 10px;}
.afo .card.swap{animation: afo-swap 180ms ease-out;}
@keyframes afo-swap{ from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce){.afo .card.swap{animation: none;}}
.afo .cta{transition: transform .12s ease, filter .12s ease;}
.afo .cta:hover{filter: brightness(1.05);}
.afo .cta:active{transform: scale(.985);}
.afo .urgency{display: grid; gap: 0; border-radius: 16px; overflow: hidden; border: 1px solid rgba(var(--gold), .38);
             background: linear-gradient(180deg, rgba(var(--gold), .09), rgba(var(--gold), .02));}
.afo .seats{padding: 12px 14px 12px; border-bottom: 1px solid rgba(var(--gold), .20);}
.afo .seats-head{display: flex; justify-content: space-between; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 9px;}
.afo .seats-head b{font-size: 15px; font-weight: 800; color: rgb(var(--gold));}
.afo .seats-head span{font-size: 12.5px; font-weight: 600; color: var(--text-2);}
.afo .seats-bar{display: grid; grid-template-columns: repeat(20, minmax(0, 1fr)); gap: 3px;}
.afo .seats-bar i{height: 7px; border-radius: 2px; background: rgba(255,255,255,.10);}
.afo .seats-bar i.taken{background: rgba(var(--gold), .45);}
.afo .seats-bar i.yours{background: rgb(var(--gold)); box-shadow: 0 0 10px rgba(var(--gold), .8);}
@media (prefers-reduced-motion: no-preference){.afo .seats-bar i.taken{animation: afo-seatIn .28s ease-out both; animation-delay: calc(var(--i) * 70ms);}
.afo .seats-bar i.yours{animation: afo-seatIn .28s ease-out both, afo-seatGlow 1.6s ease-in-out calc(var(--i) * 70ms + .3s) 3;
                         animation-delay: calc(var(--i) * 70ms), calc(var(--i) * 70ms + .3s);}
.afo .seats-head b{animation: afo-seatLabel .5s ease-out both; animation-delay: calc(var(--n) * 70ms + .2s);}}
@keyframes afo-seatIn{ from { opacity: 0; transform: scaleY(.3); } to { opacity: 1; transform: none; } }
@keyframes afo-seatGlow{ 0%, 100% { box-shadow: 0 0 6px rgba(var(--gold), .5); transform: scaleY(1); }
                        50% { box-shadow: 0 0 16px 2px rgba(var(--gold), .95); transform: scaleY(1.6); } }
.afo .seal{position: relative; overflow: hidden;}
@media (prefers-reduced-motion: no-preference){.afo .is-founders .seal::after{content: ''; position: absolute; inset: 0; pointer-events: none;
      background: linear-gradient(105deg, transparent 35%, rgba(255,240,210,.22) 50%, transparent 65%);
      transform: translateX(-120%); animation: afo-sheen 1.1s ease-out .9s 1 both;}
.afo .cd-units i{animation: afo-colon 2s ease-in-out infinite;}
.afo .is-founders .cta{position: relative; overflow: hidden;}
.afo .is-founders .cta::after{content: ''; position: absolute; inset: 0; pointer-events: none;
      background: linear-gradient(105deg, transparent 38%, rgba(255,255,255,.45) 50%, transparent 62%);
      transform: translateX(-120%); animation: afo-sheen 1s ease-out 3s 1 both;}}
@keyframes afo-sheen{ to { transform: translateX(120%); } }
@keyframes afo-colon{ 0%, 100% { opacity: .95; } 50% { opacity: .35; } }
@keyframes afo-seatLabel{ from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: none; } }
.afo .countdown{display: grid !important; justify-items: center; gap: 6px; padding: 12px 14px 12px !important; border: 0 !important; border-radius: 0 !important; background: transparent !important;}
.afo .cd-head{font-size: 12px; font-weight: 750; letter-spacing: .08em; text-transform: uppercase; color: #d8e2f6;}
.afo .cd-units{display: flex; align-items: flex-start; gap: 8px;}
.afo .cd-units div{display: grid; justify-items: center; min-width: 58px; padding: 6px 4px 4px; border-radius: 10px; background: rgba(4,6,12,.55); border: 1px solid rgba(var(--gold), .22);}
.afo .cd-units b{font-size: 28px; line-height: 1; font-weight: 820; color: rgb(var(--gold)); font-variant-numeric: tabular-nums;}
.afo .cd-units span{margin-top: 3px; font-size: 12px; font-weight: 650; letter-spacing: .06em; text-transform: uppercase; color: var(--text-3);}
.afo .cd-units i{font-style: normal; font-size: 24px; font-weight: 800; color: rgba(var(--gold), .6); padding-top: 4px;}
.afo .cd-note{margin: 0; font-size: 12px; color: var(--text-2); text-align: center;}
@media (min-width: 700px){.afo .card{width: 460px; padding: 28px 28px 20px;}
.afo .card h1{font-size: 30px;}}
@media (max-width: 380px){.afo .card{padding: 20px 16px 14px; gap: 14px;}
.afo .syllabus{column-gap: 10px;}}
.afo .perks3{list-style: none; margin: 0; padding: 4px 0; display: grid; gap: 12px;}
.afo .afo-impact, .afo .afo-action{display: flex; flex-direction: column; gap: 14px; min-width: 0;}
@media (min-width: 1024px){
  .afo .card.is-founders{width: min(920px, 100%); display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    column-gap: 36px; align-items: center; padding: 32px 36px 24px;}
  .afo .card.is-founders .afo-impact{gap: 18px;}
  .afo .card.is-founders .afo-impact .center{align-items: flex-start; text-align: left;}
  .afo .card.is-founders .afo-impact .center > *{align-self: flex-start !important; text-align: left;}
  .afo .card.is-founders .afo-impact h1{font-size: 32px;}
  .afo .card.is-founders .afo-action{padding-left: 36px; border-left: 1px solid rgba(var(--gold), .22); align-self: stretch; justify-content: center;}
}
/* Móvil bajo (360×740 y parecidos): mismo contenido, más compacto, para que quepa sin desplazarse. */
@media (max-width: 440px) and (max-height: 800px){
  .afo{padding: 8px;}
  .afo .card.is-founders{gap: 10px; padding: 16px 16px 10px;}
  .afo .card.is-founders .afo-impact, .afo .card.is-founders .afo-action{gap: 10px;}
  .afo .card.is-founders h1{font-size: 23px;}
  .afo .card.is-founders .seal{padding: 6px 20px 8px;}
  .afo .card.is-founders .seal b{font-size: 44px;}
  .afo .card.is-founders .seal span{font-size: 13px;}
  .afo .card.is-founders .perks3{gap: 7px; padding: 0;}
  .afo .card.is-founders .perks3 b{font-size: 14px;}
  .afo .card.is-founders .perks3 span{font-size: 12.5px;}
  .afo .card.is-founders .cta{min-height: 46px;}
  .afo .card.is-founders .quiet{min-height: 40px;}
  .afo .card.is-founders .terms{margin-top: -8px;}
}
.afo .perks3 li{display: grid; grid-template-columns: 36px minmax(0, 1fr); gap: 12px; align-items: center;}
.afo .perks3{gap: 10px;}
.afo .perks3 li{grid-template-columns: 18px minmax(0, 1fr) !important; align-items: start !important; gap: 12px !important;}
.afo .perks3 .pic{width: 16px; height: 16px; margin-top: 3px; filter: drop-shadow(0 0 6px rgba(var(--gold), .55));}
.afo .perks3 span{font-size: 13px; line-height: 1.35; color: var(--text-2);}
.afo .perks3 b{display: block; font-size: 15px; color: var(--text-bright);}
.afo .syllabus{list-style: none; counter-reset: c; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px;}
.afo .syllabus li{counter-increment: c; display: grid; grid-template-columns: 22px minmax(0, 1fr); align-items: center; gap: 8px;
                 min-height: 40px; padding: 6px 10px; border-radius: 10px; background: rgba(255,255,255,.025); border: 1px solid rgba(255,255,255,.07);
                 font-size: 12.5px; line-height: 1.25; font-weight: 600; color: #dfe6f4;}
.afo .syllabus li::before{content: counter(c, decimal-leading-zero); font-size: 12px; font-weight: 800; letter-spacing: .02em;
                         color: rgb(var(--gold)); font-variant-numeric: tabular-nums;}
.afo .terms{margin-top: -10px; text-align: center;}
.afo .terms summary{list-style: none; cursor: pointer; display: inline-block; min-height: 32px; padding: 6px 8px; font-size: 12px; font-weight: 600; color: var(--text-3);}
.afo .terms summary::-webkit-details-marker{display: none;}
.afo .terms p{margin: 2px 0 0; font-size: 12px; line-height: 1.45; color: var(--text-3); text-align: left;}
.afo .badge-founder{width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; margin: 4px 0 2px;
                   background: linear-gradient(145deg, rgba(var(--gold), .34), rgba(var(--gold), .06)); border: 1px solid rgba(var(--gold), .6);
                   box-shadow: 0 0 40px -6px rgba(var(--gold), .55), inset 0 1px 0 rgba(255,240,210,.25);}
.afo .badge-founder i{width: 24px; height: 24px; border-radius: 7px; transform: rotate(45deg);
                     background: linear-gradient(145deg, #fff3d6, #c99a4a); box-shadow: 0 0 18px rgba(var(--gold), .6);}
.afo .perks{list-style: none; margin: 0; padding: 0; display: grid; gap: 8px;}
.afo .perks li{display: grid; gap: 1px; padding: 11px 14px 11px 40px; position: relative; border-radius: 14px;
              background: var(--cell); border: 1px solid rgba(var(--gold), .22);}
.afo .perks li::before{content: ''; position: absolute; left: 15px; top: 17px; width: 11px; height: 6px;
                      border-left: 2px solid rgb(var(--gold)); border-bottom: 2px solid rgb(var(--gold)); transform: rotate(-45deg);}
.afo .perks b{font-size: 15px; color: var(--text-bright);}
.afo .perks span{font-size: 13px; color: var(--text-2);}
.afo .fine{margin: -6px 0 0; text-align: center; font-size: 12px; color: rgba(150,160,180,.72);}
.afo .how summary{text-align: center; font-size: 12.5px; font-weight: 600; color: var(--text-3);}
.afo .how ul{margin: 4px 0 0; padding-left: 18px; font-size: 13px; color: var(--text-2); display: grid; gap: 4px;}
.afo{position:fixed;inset:0;z-index:2147483000;min-height:0;display:grid;place-items:center;overflow-y:auto;padding:16px;background:rgba(4,5,7,.82);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.afo[hidden]{display:none}
.afo .card{margin:auto}
@media (max-width:520px){.afo{padding:10px;place-items:start center}}
@media (max-width:520px){.afo .is-founders > .center{order:0}.afo .is-founders .urgency{order:1}.afo .is-founders .perks3{order:2}
.afo .is-founders .cta{order:3}.afo .is-founders .quiet{order:4}.afo .is-founders .syllabus{order:5}.afo .is-founders .terms{order:6;margin-top:0}}
.afo-recover{--gold:222,190,130;display:flex;align-items:center;gap:10px;width:100%;min-height:44px;margin:12px 0;padding:10px 14px;cursor:pointer;text-align:left;border-radius:14px;border:1px solid rgba(var(--gold),.28);background:rgba(var(--gold),.05);font-size:13.5px;color:#d8e2f6;font-family:inherit}
/* Rubén 30-12: «que respire igual por arriba y por abajo». El aviso va justo tras la tarjeta del patrimonio,
   cuyo margen inferior (28 px; 12 px hasta 640 px) ya da el hueco de arriba: el aviso no suma nada encima y
   deja ESE mismo hueco debajo, antes de las tarjetas de categoría. */
.dashboard-top + .afo-recover{margin:0 0 28px}
@media (max-width:640px){.dashboard-top + .afo-recover{margin:0 0 var(--space-2,12px)}}
.afo-recover b{color:rgb(var(--gold));font-variant-numeric:tabular-nums}
.afo-recover em{margin-left:auto;font-style:normal;font-weight:700;color:rgb(var(--gold))}
.afo-recover .rstar{flex:none;width:12px;height:12px;background:linear-gradient(180deg,#fff3d6,#c99a4a);clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);filter:drop-shadow(0 0 4px rgba(var(--gold),.6))}
`; document.head.appendChild(st);
    var r = document.createElement('div'); r.className = 'afo'; r.hidden = true;
    r.setAttribute('role', 'dialog'); r.setAttribute('aria-modal', 'true'); r.setAttribute('aria-label', 'Aurix Founders');
    r.innerHTML = '<article class="card" tabindex="-1" aria-live="polite"></article>';
    r.addEventListener('click', onClick);
    document.body.appendChild(r); S.root = r; return r;
  }
  // MEDICIÓN DEL CARTEL (aurix_promotions_exposure_1). Un paso founders_* como mucho UNA vez por visita y cuenta
  // (sessionStorage), por el mismo canal que el resto del embudo (_aurixRecordFunnelStep → public.funnel_events):
  // solo el paso y la hora, ningún dato personal. Nunca bloquea ni cambia lo que ve la persona: si falla, se calla.
  function track(step) {
    try {
      var k = 'aurix_founders_step_' + (typeof _aurixActiveUserId !== 'undefined' && _aurixActiveUserId ? _aurixActiveUserId + '_' : '') + step;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, '1');
    } catch (e) {}
    try { if (typeof _aurixRecordFunnelStep === 'function') _aurixRecordFunnelStep(step); } catch (e) {}
  }
  function show(k, reveal) {
    var r = mount(), card = r.querySelector('.card');
    if (r.hidden) S.returnFocus = document.activeElement;
    S.screen = k; hidePill();
    card.className = 'card' + (k === 'welcome' ? '' : ' is-founders') + (reveal ? ' reveal' : ' swap');
    card.innerHTML = SCREENS[k]();
    r.hidden = false;
    if (k === 'founders') armClock(card);
    track(k === 'welcome' ? 'founders_cover_shown' : 'founders_offer_shown');
    card.focus({ preventScroll: true });
  }
  function close() {
    if (!S.root || S.root.hidden) return;
    S.root.hidden = true; S.dismissed = true;
    track(S.screen === 'welcome' ? 'founders_cover_later' : 'founders_offer_later');
    try { sessionStorage.setItem('aurix_founders_dismissed', '1'); } catch (e) {}
    if (S.screen === 'founders') { rpc('aurix_founders_offer_event', { p_kind: 'close' }).catch(function () {}); showPill(); }
    else showDoor();
    try { if (S.returnFocus && S.returnFocus.focus) S.returnFocus.focus({ preventScroll: true }); } catch (e) {}
  }
  // Escape = «Ahora no» (accesibilidad del diálogo). Sin «×» ni cierre al pulsar fuera: evita perder la oferta sin querer.
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.root && !S.root.hidden) { e.preventDefault(); close(); } });

  // El reloj (y la invitación) arrancan SÓLO con la oferta a la vista: ≥60 % en pantalla y pestaña visible.
  function armClock(card) {
    var target = card.querySelector('.urgency'); if (!target) return;
    var go = function () { if (document.visibilityState !== 'visible') return; if (io) io.disconnect(); startCountdown(true); };
    var io = window.IntersectionObserver ? new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting && e.intersectionRatio >= .6; })) go(); }, { threshold: [0, .6, 1] }) : null;
    if (io) io.observe(target); else go();
  }
  function startCountdown(open) {
    if (!window.AurixPromoCountdown) return;
    if (!S.cd) S.cd = window.AurixPromoCountdown.createCountdown({
      fetchState: function (o) { return rpc(o ? 'aurix_founders_offer_open' : 'aurix_founders_offer_state').then(function (s) { S.state = keep(s); return s; }); },
      now: Date.now, setInterval: setInterval.bind(window), clearInterval: clearInterval.bind(window), onChange: paint
    });
    return open ? S.cd.visible() : S.cd.revalidate();
  }
  // Plaza EXCLUSIVA: al emitirse la invitación el servidor aparta SU número; si difiere de la vista previa, se corrige.
  function repaintSeat() {
    var n = S.state && S.state.seatNumber, cap = (S.state && S.state.capacity) || 20, box = S.root && S.root.querySelector('.seats');
    if (!n || !box || Number(box.getAttribute('data-n')) === n) return;
    box.setAttribute('data-n', n); box.style.setProperty('--n', n);
    var b = box.querySelector('.seats-head b'); if (b) b.textContent = L().seat(n, cap);
    box.querySelectorAll('.seats-bar i').forEach(function (el, i) { el.className = i < n - 1 ? 'taken' : i === n - 1 ? 'yours' : ''; });
  }
  function paint(v) {
    repaintSeat();
    if (v.kind === 'open' && v.remaining != null) {
      var x = window.AurixPromoCountdown.parts(v.remaining);
      [S.root, S.pill].forEach(function (el) { if (!el) return; el.querySelectorAll('[data-cd]').forEach(function (b) { b.textContent = x[Number(b.getAttribute('data-cd'))]; }); });
      var pt = S.pill && S.pill.querySelector('b'); if (pt) pt.textContent = x.join(':');
      return;
    }
    if (v.kind === 'expired') { hidePill(); if (S.root && !S.root.hidden && S.screen === 'founders') show('expired'); }
    if (v.kind === 'full' && S.root && !S.root.hidden && S.screen === 'founders') show('full');
  }

  // Aviso discreto en el Panel para volver a la oferta (diseño de Marketing, docs/founders/academia.html):
  // sólo si la invitación ya se emitió y sigue vigente. No arranca el reloj.
  function showPill() {
    if (!S.cd || S.cd.current().kind !== 'open') return;
    var anchor = document.querySelector('.dashboard-top'); if (!anchor) return;
    if (!S.pill) {
      S.pill = document.createElement('button'); S.pill.type = 'button'; S.pill.className = 'afo-recover';
      S.pill.addEventListener('click', function () { rpc('aurix_founders_offer_event', { p_kind: 'reopen' }).catch(function () {}); show('founders', true); });
    }
    if (!S.pill.isConnected) anchor.insertAdjacentElement('afterend', S.pill);
    S.pill.innerHTML = '<span class="rstar" aria-hidden="true"></span><span>' + esc(L().pill) + ' · <b>--:--:--</b></span><em>' + esc(L().see) + '</em>';
    S.pill.hidden = false;
    paint(S.cd.current());
  }
  function hidePill() { if (S.pill) S.pill.hidden = true; }
  // SEGUNDA PUERTA (Marketing, 28-12). Quien cerró la portada o ya agotó las apariciones automáticas no vuelve a ver
  // ventanas: ve, sólo en el Panel y mientras la oferta siga disponible para su cuenta, el mismo aviso discreto que la
  // plaza reservada, sin reloj (la invitación no ha empezado). Al pulsarlo se abre la oferta (y arranca su reloj).
  function showDoor() {
    if (!S.state || S.state.state !== 'not_shown') return;
    var anchor = document.querySelector('.dashboard-top'); if (!anchor) return;
    if (!S.pill) {
      S.pill = document.createElement('button'); S.pill.type = 'button'; S.pill.className = 'afo-recover';
      S.pill.addEventListener('click', function () {
        if (S.state && S.state.state === 'not_shown') { track('founders_door_open'); return show('founders', true); }
        rpc('aurix_founders_offer_event', { p_kind: 'reopen' }).catch(function () {}); show('founders', true);
      });
    }
    if (!S.pill.isConnected) anchor.insertAdjacentElement('afterend', S.pill);
    S.pill.innerHTML = '<span class="rstar" aria-hidden="true"></span><span>' + esc(L().door) + '</span><em>' + esc(L().see) + '</em>';
    S.pill.hidden = false;
    track('founders_door_shown');
  }
  // INTERRUMPIR POCO. La portada se abre sola como mucho DOS veces por cuenta, con 3 días entre una y otra; después,
  // sólo la puerta discreta. Contador por cuenta en este dispositivo (la clave lleva el id: no se mezcla entre
  // cuentas) con la fecha y el número de apariciones: ningún dato personal.
  var AUTO_MAX = 2, AUTO_GAP = 3 * 864e5;
  var autoKey = function () { return 'aurix_founders_auto_' + (typeof _aurixActiveUserId !== 'undefined' && _aurixActiveUserId ? _aurixActiveUserId : 'anon'); };
  function autoAllowed() {
    try { var a = JSON.parse(localStorage.getItem(autoKey()) || 'null'); if (!a || !a.n) return true; return a.n < AUTO_MAX && Date.now() - a.t >= AUTO_GAP; }
    catch (e) { return true; }
  }
  function autoCount() {
    try { var a = JSON.parse(localStorage.getItem(autoKey()) || 'null') || { n: 0 }; localStorage.setItem(autoKey(), JSON.stringify({ n: (a.n || 0) + 1, t: Date.now() })); } catch (e) {}
  }

  function toast(msg) { try { if (typeof _aurixBillingToast === 'function') return _aurixBillingToast(msg, 'error'); } catch (e) {} }
  function pay() { try { if (typeof _aurixBillingCheckout === 'function') return _aurixBillingCheckout(S.annual ? 'year' : 'month', 'founders'); } catch (e) {} }

  // Antes de aceptar: estado FRESCO del servidor. offer_open es idempotente (nunca amplía la invitación), así
  // que también cubre a quien pulsa antes de que el reloj llegara a arrancar.
  function accept() {
    if (S.busy) return; S.busy = true;
    var p = startCountdown(true);
    Promise.resolve(p).then(function (v) {
      var k = v && v.kind;
      if (k === 'checkout' || k === 'already') { S.root.hidden = true; return pay(); }
      if (k === 'full') return show('full');
      if (k === 'expired') return show('expired');
      if (k !== 'open') { toast(L().err); return; }
      rpc('aurix_founders_offer_event', { p_kind: 'checkout' }).catch(function () {});
      return rpc('aurix_founders_hold').then(function (res) {
        if (res === 'ok' || res === 'already') { S.root.hidden = true; return pay(); }
        if (res === 'all_reserved') return show('full');
        if (res === 'invitation_expired' || res === 'no_invitation') return show('expired');
        toast(L().err);
      });
    }).catch(function () { toast(L().err); }).then(function () { S.busy = false; });
  }

  function onClick(e) {
    var b = e.target.closest('button[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'annual' || a === 'monthly') { S.annual = a === 'annual'; return show('welcome'); }
    if (a === 'reveal') { track('founders_cover_open'); return show('founders', true); }
    if (a === 'close') return close();
    if (a === 'accept') return accept();
    if (a === 'plain') { S.root.hidden = true; return pay(); }
  }

  // La bienvenida de la app (#welcomeOfferOverlay, «Activar mis 30 días gratis») ES la pantalla 1 de Marketing.
  // Con el interruptor encendido y la oferta disponible, su botón no va al pago: la misma intención se
  // transforma en la sorpresa de Founders. Sin oferta disponible, la app sigue exactamente igual.
  var offerable = function () { var st = S.state && S.state.state; return st === 'not_shown' || st === 'open'; };
  var appWelcomePending = function () {
    try {
      var ov = document.getElementById('welcomeOfferOverlay');
      if (ov && ov.classList.contains('is-open')) return true;
      return typeof aurixWelcomeOfferEligible === 'function' && !!aurixWelcomeOfferEligible() && typeof _aurixWoSeen === 'function' && !_aurixWoSeen();
    } catch (e) { return false; }
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#welcomeOfferOverlay [data-wo="cta"]');
    if (!b || !offerable()) return;
    e.stopImmediatePropagation(); e.preventDefault();
    try { if (typeof _aurixWoClose === 'function') _aurixWoClose('cta'); } catch (x) {}
    track('founders_app_welcome_open');
    show('founders', true);
  }, true);

  // Arranque: sesión iniciada, sin Premium efectivo y con la oferta disponible para esta cuenta.
  function premium() { try { return typeof hasAurixPremiumAccess === 'function' && hasAurixPremiumAccess(); } catch (e) { return false; } }
  function start() {
    var c = client();
    if (!c || !c.auth) return;
    c.auth.getSession().then(function (r) {
      if (!r || !r.data || !r.data.session || premium()) return;
      return rpc('aurix_founders_offer_state').then(function (s) {
        S.state = keep(s); var st = s && s.state;
        if (st === 'not_shown' || st === 'open') track('founders_eligible');
        // Si podía verlo y no se le enseña, se apunta POR QUÉ: «no sale» y «no convence» no son lo mismo.
        if (st === 'not_shown') {
          if (S.dismissed) track('founders_skip_dismissed');
          else if (appWelcomePending()) track('founders_skip_app_welcome');
          else if (autoAllowed()) { autoCount(); show('welcome'); }
          else track('founders_skip_quiet');
          // Sin ventana, la puerta discreta queda en el Panel (también si la cerró en esta visita).
          if ((S.root == null || S.root.hidden) && !appWelcomePending()) showDoor();
        }
        else if (st === 'open') { startCountdown(false).then(function () { if (S.dismissed) { track('founders_skip_dismissed'); showPill(); } else show('founders'); }); }
      });
    }).catch(function () {});
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && S.cd) S.cd.revalidate(); });
  window.addEventListener('online', function () { if (S.cd) S.cd.revalidate(); });
  window.AurixFoundersOffer = { start: start, show: show };
  var boot = function () { setTimeout(start, 2500); };
  if (document.readyState === 'complete') boot(); else window.addEventListener('load', boot);
})();

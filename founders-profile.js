// AURIX FOUNDERS · perfil de fundador en la app (Marketing, 23-12-2026). Prototipo: docs/founders/perfil.html.
// Tras el MISMO interruptor que el cartel (AURIX_FOUNDERS_UI / localStorage aurix_founders_ui='1'); apagado no hace nada.
//   · Menú de cuenta: bajo el nombre, «Fundador nº N» (o «Plaza de fundador nº N reservada» en la prueba).
//   · Configuración → Membresía: tarjeta de fundador ENCIMA de la tarjeta del plan, que no se toca.
// A PRUEBA DE CAMBIOS: la identidad sale de la PLAZA (public.aurix_founders_me), nunca del precio ni del plan; ningún texto
// dice «gratis» ni una cifra, así que si mañana los cursos son de pago el fundador sigue viendo «incluida».
// Sin datos (RPC ausente, error, sin sesión) no se pinta NADA; al cerrar sesión se borra lo pintado.
(function () {
  'use strict';
  var on = function () {
    if (window.AURIX_FOUNDERS_UI === true) return true;
    try { return localStorage.getItem('aurix_founders_ui') === '1'; } catch (e) { return false; }
  };
  if (!on()) return;

  var D = 864e5;
  var EN = function () { try { return typeof lang !== 'undefined' && lang === 'en'; } catch (e) { return false; } };
  var T = {
    es: { founder: function (n) { return 'Fundador nº ' + n; }, reserved: function (n) { return 'Plaza de fundador nº ' + n + ' reservada'; },
          title: 'Fundador', since: function (t, d) { return 'Tanda ' + t + ' · Desde el ' + d; },
          p1: 'Academia Aurix incluida', p1s: 'Acceso a todos los cursos mientras sigas en Premium',
          p2: 'Comunidad Aurix', p2s: 'Con tu insignia de fundador',
          p3: 'Ventajas exclusivas de Founder', p3s: 'Lo próximo que lancemos, primero para ti', active: 'Activa',
          courses: 'Tus cursos', of: ' de ', pick: 'Tienes un curso por elegir', next: function (d) { return 'Tu próximo curso se abre el ' + d; },
          all: 'Todos tus cursos están abiertos',
          resT: function (n) { return 'Tu plaza de fundador nº ' + n + ' está reservada'; },
          resS: function (d) { return 'Se confirma con tu primer pago, el ' + d + '. Ese día recibes tu insignia y se abre tu academia.'; },
          resS0: 'Se confirma con tu primer pago. Ese día recibes tu insignia y se abre tu academia.',
          lostT: function (n) { return 'Fuiste fundador nº ' + n + ' de Aurix'; },
          lostS: 'Tus avances, notas y certificados siguen en tu perfil.' },
    en: { founder: function (n) { return 'Founder no. ' + n; }, reserved: function (n) { return 'Founder seat no. ' + n + ' reserved'; },
          title: 'Founder', since: function (t, d) { return 'Group ' + t + ' · Since ' + d; },
          p1: 'Aurix Academy included', p1s: 'Access to every course while you stay on Premium',
          p2: 'Aurix Community', p2s: 'With your founder badge',
          p3: 'Exclusive Founder perks', p3s: 'Whatever we launch next, you get it first', active: 'Active',
          courses: 'Your courses', of: ' of ', pick: 'You have a course to choose', next: function (d) { return 'Your next course opens on ' + d; },
          all: 'All your courses are open',
          resT: function (n) { return 'Your founder seat no. ' + n + ' is reserved'; },
          resS: function (d) { return 'It is confirmed with your first payment, on ' + d + '. That day you get your badge and your academy opens.'; },
          resS0: 'It is confirmed with your first payment. That day you get your badge and your academy opens.',
          lostT: function (n) { return 'You were Aurix founder no. ' + n; },
          lostS: 'Your progress, notes and certificates stay in your profile.' }
  };
  var L = function () { return EN() ? T.en : T.es; };
  var fmt = function (t, year) {
    var o = { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long' }; if (year) o.year = 'numeric';
    try { return new Intl.DateTimeFormat(EN() ? 'en-GB' : 'es-ES', o).format(new Date(t)); } catch (e) { return ''; }
  };
  var ms = function (v) { var t = v == null ? NaN : Date.parse(v); return isFinite(t) ? t : null; };
  var client = function () { try { return typeof supabaseClient !== 'undefined' ? supabaseClient : null; } catch (e) { return null; } };

  var STAR = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M12 2.5c.5 4.6 2.4 6.9 9.5 9.5-7.1 2.6-9 4.9-9.5 9.5-.5-4.6-2.4-6.9-9.5-9.5 7.1-2.6 9-4.9 9.5-9.5Z" fill="#e2bd78"/></svg>';
  var CREST = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6 19 5.4v5.4c0 4.5-2.9 8.1-7 9.7-4.1-1.6-7-5.2-7-9.7V5.4Z" fill="rgba(226,189,120,.22)" stroke="#e2bd78" stroke-width="1.3" stroke-linejoin="round"/><path d="m9 15.2 3-7.4 3 7.4" fill="none" stroke="#e2bd78" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CSS =
    '.fp-tag{display:inline-flex;align-items:center;gap:6px;margin-top:4px;font-size:12.5px;font-weight:650;color:rgb(230,196,128)}' +
    '.fp-card{position:relative;overflow:hidden;margin:0 0 14px;border-radius:20px;padding:20px;border:1px solid rgba(230,196,128,.42);' +
      'background:radial-gradient(80% 70% at 100% 0%,rgba(230,196,128,.18),transparent 60%),radial-gradient(70% 60% at 0% 100%,rgba(77,141,255,.14),transparent 60%),linear-gradient(160deg,#121a2e,#080c18);color:#e8ecf4}' +
    '.fp-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}' +
    '.fp-crest{flex:none;width:56px;height:56px;border-radius:16px;display:grid;place-items:center;background:linear-gradient(145deg,rgba(230,196,128,.30),rgba(230,196,128,.05));border:1px solid rgba(230,196,128,.55);box-shadow:0 0 32px -8px rgba(230,196,128,.6)}' +
    '.fp-crest svg{width:30px;height:30px}' +
    '.fp-eyebrow{font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:rgb(230,196,128)}' +
    '.fp-card h3{margin:4px 0 2px;font-size:24px;line-height:1.1;font-weight:800;color:#fff}' +
    '.fp-since,.fp-card p{margin:0;font-size:13.5px;color:#b8bfcc}' +
    '.fp-num{font-variant-numeric:tabular-nums}' +
    '.fp-perks{list-style:none;margin:16px 0 0;padding:0;display:grid;gap:10px}' +
    '.fp-perks li{display:grid;grid-template-columns:14px minmax(0,1fr) auto;gap:12px;align-items:start;font-size:13.5px;color:#b8bfcc}' +
    '.fp-perks li svg{margin-top:3px}.fp-perks b{display:block;color:#fff;font-size:14.5px}' +
    '.fp-ok{font-size:11.5px;font-weight:750;color:#6fd6a0;white-space:nowrap}' +
    '.fp-prog{margin-top:16px;padding:14px;border-radius:14px;background:rgba(4,6,12,.5);border:1px solid rgba(230,196,128,.2);display:grid;gap:8px}' +
    '.fp-row{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:13.5px;color:#b8bfcc}.fp-row b{color:#fff;font-size:15px}' +
    '.fp-bar{height:6px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden}.fp-bar i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#c99a4a,#fff3d6)}' +
    '.fp-soft{padding:16px;display:grid;gap:6px}.fp-soft b{color:#fff;font-size:15px}' +
    '.fp-soft.is-lost{border-color:rgba(255,255,255,.1);background:rgba(255,255,255,.03)}';

  var S = { me: null, at: 0, busy: false };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); }
  function css() { if (document.getElementById('fpCss')) return; var st = document.createElement('style'); st.id = 'fpCss'; st.textContent = CSS; document.head.appendChild(st); }
  function clear() { ['fpTag', 'fpCard'].forEach(function (id) { var el = document.getElementById(id); if (el) el.remove(); }); }

  // Cursos abiertos y la próxima fecha, con el MISMO calendario del motor (días desde el primer pago).
  function progress(me) {
    var F = window.AurixFounders, seat = me.seat, total = F && F.CATALOG ? F.CATALOG.length : 10;
    var owned = {}; (me.choices || []).concat(me.purchases || []).forEach(function (c) { if (c && c.course) owned[c.course] = 1; });
    var opened = Math.min(total, Object.keys(owned).length);
    var sched = F && F.SCHEDULES && F.SCHEDULES[seat.schedule || 'original'], P = ms(seat.firstPaymentAt), now = ms(me.serverNow) || Date.now();
    var r = { opened: opened, total: total, pick: false, next: null };
    if (!sched || P == null) return r;
    var credits = sched.trialChoices, next = null;
    sched.offsets.forEach(function (d) { var t = P + d * D; if (t <= now) credits++; else if (next == null) next = t; });
    var used = (me.choices || []).length;
    r.pick = credits > used && opened < total; r.next = r.pick ? null : next;
    return r;
  }

  function render() {
    clear();
    var me = S.me, seat = me && me.seat, l = L();
    if (!seat || seat.seatNo == null) return;
    var n = esc(seat.seatNo), st = seat.status, paid = ms(seat.firstPaymentAt) != null;
    css();
    var who = document.querySelector('#menuPanel .menu-identity');
    if (who && (st === 'confirmed' || st === 'reserved')) {
      var tag = document.createElement('span'); tag.id = 'fpTag'; tag.className = 'fp-tag';
      tag.innerHTML = STAR + '<span>' + esc(st === 'confirmed' ? l.founder(seat.seatNo) : l.reserved(seat.seatNo)) + '</span>';
      who.appendChild(tag);
    }
    var plan = document.getElementById('planCardCurrent');
    if (!plan || !plan.parentNode) return;
    var html = '';
    if (st === 'confirmed') {
      var p = progress(me);
      html = '<div class="fp-top"><div><span class="fp-eyebrow">Aurix Founders</span><h3>' + l.title + ' <span class="fp-num">nº ' + n + '</span></h3>' +
        '<p class="fp-since">' + esc(l.since(seat.tanda || 1, paid ? fmt(ms(seat.firstPaymentAt), true) : '')) + '</p></div><div class="fp-crest">' + CREST + '</div></div>' +
        '<ul class="fp-perks">' +
          '<li>' + STAR + '<span><b>' + l.p1 + '</b>' + l.p1s + '</span><span class="fp-ok">' + l.active + '</span></li>' +
          '<li>' + STAR + '<span><b>' + l.p2 + '</b>' + l.p2s + '</span><span class="fp-ok">' + l.active + '</span></li>' +
          '<li>' + STAR + '<span><b>' + l.p3 + '</b>' + l.p3s + '</span><span class="fp-ok">' + l.active + '</span></li>' +
        '</ul>' +
        '<div class="fp-prog"><div class="fp-row"><span>' + l.courses + '</span><b class="fp-num">' + p.opened + l.of + p.total + '</b></div>' +
          '<div class="fp-bar"><i style="width:' + Math.round(p.opened / p.total * 100) + '%"></i></div>' +
          '<div class="fp-row"><span>' + esc(p.pick ? l.pick : p.next ? l.next(fmt(p.next)) : l.all) + '</span></div></div>';
    } else if (st === 'reserved') {
      var te = ms(seat.trialEnd);
      html = '<span class="fp-eyebrow">Aurix Founders</span><b>' + esc(l.resT(seat.seatNo)) + '</b><p>' + esc(te ? l.resS(fmt(te)) : l.resS0) + '</p>';
    } else if (st === 'lost' && paid) {
      html = '<b>' + esc(l.lostT(seat.seatNo)) + '</b><p>' + l.lostS + '</p>';
    }
    if (!html) return;
    var card = document.createElement('div'); card.id = 'fpCard';
    card.className = 'fp-card' + (st === 'confirmed' ? '' : ' fp-soft') + (st === 'lost' ? ' is-lost' : '');
    card.setAttribute('data-founder-status', st);
    card.innerHTML = html;
    plan.parentNode.insertBefore(card, plan);
  }

  function refresh(force) {
    var c = client();
    if (!c || !c.rpc || !c.auth || S.busy) return;
    if (!force && S.me && Date.now() - S.at < 60e3) { render(); return; }
    S.busy = true;
    c.auth.getSession().then(function (r) {
      if (!r || !r.data || !r.data.session) { S.me = null; clear(); return null; }
      return c.rpc('aurix_founders_me').then(function (x) { if (x.error) throw x.error; S.me = x.data || null; S.at = Date.now(); render(); });
    }).catch(function () { S.me = null; clear(); }).then(function () { S.busy = false; });
  }

  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#menuToggle, [data-account-section="plan"], [data-settings-pane="plan"]') : null;
    if (t) refresh(false);
  }, true);
  var start = function () {
    var c = client();
    if (c && c.auth && c.auth.onAuthStateChange) {
      c.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT') { S.me = null; clear(); } else if (ev === 'SIGNED_IN') refresh(true); });
    }
    refresh(true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 2500); });
  else setTimeout(start, 2500);
  window.__aurixFoundersProfile = { refresh: refresh, render: render, _set: function (me) { S.me = me; S.at = Date.now(); render(); } };
})();

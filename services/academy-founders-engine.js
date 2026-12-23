(function (root) {
  'use strict';
  // AURIX FOUNDERS · motor de reglas de la oferta de fundador de Aurix Academy (intervención 7).
  //
  // Funciones PURAS: no leen el reloj, ni el navegador, ni la red. Quien llama pasa `now` (ms UTC) y el
  // estado de la cuenta tal como lo conoce el SERVIDOR (suscripción, cobros conciliados, fallos, plaza,
  // compras, elecciones). Así las mismas reglas sirven para el servidor, la interfaz y las simulaciones,
  // y ningún dato del cliente puede conceder un derecho.
  //
  // Invariantes que este módulo garantiza (y prueba docs/AURIX-FOUNDERS-ENGINE-harness.js):
  //   · `trialing` NUNCA es un cobro: el fundador se confirma sólo con un pago POSITIVO de la MISMA suscripción.
  //   · La plaza confirmada perdida sigue contando en el histórico de su tanda y no se reingresa.
  //   · La gracia empieza en el PRIMER fallo real de esa factura y dura 48 h exactas; un reintento no la reinicia.
  //   · Un estado incierto (señal de cobro no disponible) bloquea nuevas concesiones, pero no libera ni quita nada.
  //   · Los dos calendarios (piloto con curso en prueba / original) nunca se mezclan en una misma cuenta.
  //   · Una compra individual nunca consume una elección, ni una elección puede recaer en un curso ya comprado.

  var HOUR = 3600000, DAY = 24 * HOUR;
  var GRACE_MS = 48 * HOUR;
  var HOLD_MS = 30 * 60000;              // retención técnica antes de Stripe (sesión de Checkout)

  // Catálogo real de Aurix Academy (ids = carpetas de `plataforma/contenido`). PVP propuestos, IVA incluido.
  var CATALOG = [
    { id: 'basico',      name: 'Cripto básico',            price: 39,  initiation: true  },
    { id: 'inversion',   name: 'Empezar a invertir',       price: 49,  initiation: true  },
    { id: 'riesgo',      name: 'Gestión del riesgo',       price: 59,  initiation: false },
    { id: 'psicologia',  name: 'Psicología del inversor',  price: 59,  initiation: false },
    { id: 'fiscalidad',  name: 'Fiscalidad del inversor',  price: 69,  initiation: false },
    { id: 'fundamental', name: 'Análisis fundamental',     price: 79,  initiation: false },
    { id: 'tecnico',     name: 'Análisis técnico',         price: 79,  initiation: false },
    { id: 'metodo',      name: 'Inversor con método',      price: 129, initiation: false },
    { id: 'avanzado',    name: 'Cripto avanzado',          price: 149, initiation: false },
    // Curso 10 (decisión de Rubén, 22-12). Precio fijado por Academy (22-12): 39 €, curso de entrada.
    { id: 'finanzas',    name: 'Finanzas personales',      price: 39,  initiation: false }
  ];
  var AVAILABLE = CATALOG;
  var COURSE_IDS = AVAILABLE.map(function (c) { return c.id; });

  // Calendarios: desfase (días desde el PRIMER PAGO) de cada elección que abre el pago.
  //   piloto   → 1 curso de iniciación en la prueba + 9 elecciones: P, P+7 … P+56 (el décimo a los 56 días).
  //   original → 0 en la prueba + 10 elecciones: P, P+1, P+8 … P+57.
  var SCHEDULES = {
    piloto:   { trialChoices: 1, offsets: [0, 7, 14, 21, 28, 35, 42, 49, 56] },
    original: { trialChoices: 0, offsets: [0, 1, 8, 15, 22, 29, 36, 43, 50, 57] }
  };

  // Tandas acumuladas: 20 → 50 → 100 → 200. Sólo Rubén abre la siguiente (`openTandas`).
  var CAPACITIES = [20, 50, 100, 200];

  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }

  // ── LIBRO DE PLAZAS ────────────────────────────────────────────────────────────────────────────
  // Estado serializable. `seats[userId] = { status, tanda, at, subscriptionId, holdUntil, trialEnd }`
  // status: hold | reserved | confirmed | released | lost | expired.
  function createLedger(opts) {
    opts = opts || {};
    return {
      capacities: (opts.capacities || CAPACITIES).slice(),
      openTandas: opts.openTandas || 1,
      seats: {},
      alerts: [],          // [{ tanda, occupied, at }] una sola vez por tanda
      log: []
    };
  }

  function capacity(L) { return L.capacities[Math.min(L.openTandas, L.capacities.length) - 1]; }

  function isLive(s, now) {
    if (!s) return false;
    if (s.status === 'confirmed' || s.status === 'lost') return true;          // histórico: nunca vuelve al cupo
    if (s.status === 'reserved') return true;
    if (s.status === 'hold' || s.status === 'invited') return now < s.holdUntil;   // apartada por invitación o retenida
    return false;
  }

  // Número libre más bajo de la capacidad acumulada (espejo de academy.lowest_free_seat).
  function lowestFree(L, now) {
    var cap = capacity(L), used = {};
    Object.keys(L.seats).forEach(function (u) { var s = L.seats[u]; if (isLive(s, now) && s.seatNo) used[s.seatNo] = true; });
    for (var n = 1; n <= cap; n++) if (!used[n]) return n;
    return null;
  }

  function occupancy(L, now) {
    var o = { confirmed: 0, lost: 0, reserved: 0, hold: 0, invited: 0, total: 0 };
    Object.keys(L.seats).forEach(function (u) {
      var s = L.seats[u];
      if (!isLive(s, now)) return;
      o[s.status]++;
      o.total++;
    });
    return o;
  }

  // Estado público, sólo cualitativo (no hay contador público): open | all_reserved | complete.
  function cohortState(L, now) {
    var o = occupancy(L, now), cap = capacity(L);
    if (o.total < cap) return 'open';
    return (o.reserved + o.hold + o.invited) > 0 ? 'all_reserved' : 'complete';
  }

  function note(L, now, userId, what) { L.log.push({ at: now, user: userId, what: what }); }

  function maybeAlert(L, now) {
    var cap = capacity(L), tanda = L.openTandas, o = occupancy(L, now);
    if (o.total >= cap - 2 && !L.alerts.some(function (a) { return a.tanda === tanda; })) {
      L.alerts.push({ tanda: tanda, occupied: o.total, capacity: cap, at: now });
    }
  }

  // Antes de abrir Stripe. Una por cuenta. Nunca reingreso tras perder una plaza confirmada.
  // Emitir la invitación = apartar a esa cuenta la plaza libre más baja hasta su caducidad (plaza EXCLUSIVA;
  // decisión de Rubén, 23-12). Sin hueco no se emite nada. Espejo de academy.offer_open.
  function invite(L, userId, now, expiresAt) {
    var s = L.seats[userId];
    if (s && s.status === 'lost') return { ok: false, reason: 'former_founder' };
    if (s && isLive(s, now)) return { ok: true, seat: s, already: true };
    var no = lowestFree(L, now);
    if (no == null) return { ok: false, reason: cohortState(L, now) };
    L.seats[userId] = { status: 'invited', tanda: L.openTandas, at: now, seatNo: no,
                        holdUntil: expiresAt == null ? Infinity : expiresAt };
    note(L, now, userId, 'invited');
    maybeAlert(L, now);
    return { ok: true, seat: L.seats[userId] };
  }

  function hold(L, userId, now) {
    var s = L.seats[userId];
    if (s && s.status === 'lost') return { ok: false, reason: 'former_founder' };
    if (s && (s.status === 'confirmed' || s.status === 'reserved')) return { ok: true, seat: s, already: true };
    if (s && s.status === 'hold' && now < s.holdUntil) return { ok: true, seat: s, already: true };
    if (s && s.status === 'invited' && now < s.holdUntil) {
      // Su plaza apartada: retención hasta el final de su invitación (al menos 30 min para pagar). Mismo número.
      s.status = 'hold'; s.holdUntil = Math.max(now + HOLD_MS, s.holdUntil === Infinity ? now + HOLD_MS : s.holdUntil);
      note(L, now, userId, 'hold');
      return { ok: true, seat: s };
    }
    var st = cohortState(L, now);
    if (st !== 'open') return { ok: false, reason: st };
    L.seats[userId] = { status: 'hold', tanda: L.openTandas, at: now, holdUntil: now + HOLD_MS, seatNo: lowestFree(L, now) };
    note(L, now, userId, 'hold');
    maybeAlert(L, now);
    return { ok: true, seat: L.seats[userId] };
  }

  // La prueba se ha ACTIVADO (evento de suscripción del servidor). Convierte la retención en reserva.
  // Sin retención vigente se intenta reservar si queda cupo; si no, NO se sustituye nada en silencio:
  // la cuenta queda «prueba sin plaza» y se concilia a mano.
  function reserve(L, userId, subscriptionId, trialEnd, now) {
    var s = L.seats[userId];
    if (s && s.status === 'lost') return { ok: false, reason: 'former_founder' };
    if (s && (s.status === 'reserved' || s.status === 'confirmed')) return { ok: true, seat: s, already: true };
    var holding = s && s.status === 'hold' && now < s.holdUntil;
    if (!holding && cohortState(L, now) !== 'open') return { ok: false, reason: 'no_seat_needs_reconciliation' };
    L.seats[userId] = { status: 'reserved', tanda: holding ? s.tanda : L.openTandas, at: now,
                        seatNo: holding ? s.seatNo : lowestFree(L, now),
                        subscriptionId: subscriptionId, trialEnd: trialEnd };
    note(L, now, userId, 'reserved');
    maybeAlert(L, now);
    return { ok: true, seat: L.seats[userId] };
  }

  // Primer pago positivo conciliado de la MISMA suscripción. Un pago a cero o de otra suscripción no vale.
  function confirm(L, userId, payment, now) {
    var s = L.seats[userId];
    if (!s || s.status !== 'reserved') return { ok: false, reason: s ? 'not_reserved_' + s.status : 'no_seat' };
    if (!payment || !(payment.amount > 0)) return { ok: false, reason: 'not_a_positive_payment' };
    if (payment.subscriptionId !== s.subscriptionId) return { ok: false, reason: 'other_subscription' };
    s.status = 'confirmed'; s.confirmedAt = payment.paidAt; s.firstPaymentAt = payment.paidAt;
    note(L, now, userId, 'confirmed');
    return { ok: true, seat: s };
  }

  // La reserva termina sin pago (prueba cancelada o fin de gracia del primer cobro). Vuelve al cupo.
  function release(L, userId, now, reason) {
    var s = L.seats[userId];
    if (!s || (s.status !== 'reserved' && s.status !== 'hold')) return { ok: false };
    s.status = 'released'; s.endedAt = now; s.reason = reason || 'unpaid';
    note(L, now, userId, 'released');
    return { ok: true };
  }

  // Un fundador confirmado deja de pagar: sigue contando en su tanda y no puede volver como fundador.
  function lose(L, userId, now, reason) {
    var s = L.seats[userId];
    if (!s || s.status !== 'confirmed') return { ok: false };
    s.status = 'lost'; s.endedAt = now; s.reason = reason || 'canceled';
    note(L, now, userId, 'lost');
    return { ok: true };
  }

  function expireHolds(L, now) {
    Object.keys(L.seats).forEach(function (u) {
      var s = L.seats[u];
      if ((s.status === 'hold' || s.status === 'invited') && now >= s.holdUntil) { note(L, now, u, s.status + '_expired'); s.status = 'expired'; }
    });
  }

  function openNextTanda(L) {
    if (L.openTandas < L.capacities.length) L.openTandas++;
    return capacity(L);
  }

  // ── COBRO: primer pago, gracia e incertidumbre ─────────────────────────────────────────────────
  // account.billing = {
  //   known: bool,                        // ¿el servidor tiene una lectura fiable? false ⇒ estado incierto
  //   subscriptionId, status,             // estado de Stripe tal como lo guarda el webhook
  //   trialEnd, periodEnd, cancelAtPeriodEnd,
  //   payments: [{ invoiceId, subscriptionId, amount, paidAt, refundedAt, disputedAt, disputeWon }],
  //   failures: [{ invoiceId, at, resolvedAt }]     // cada intento fallido (el webhook los registra todos)
  // }
  function validPayments(b) {
    return (b.payments || []).filter(function (p) {
      return p.amount > 0 && p.subscriptionId === b.subscriptionId && !p.refundedAt;
    }).sort(function (a, b2) { return a.paidAt - b2.paidAt; });
  }

  function firstPaymentAt(b) {
    var v = validPayments(b);
    return v.length ? v[0].paidAt : null;
  }

  function openDispute(b) {
    return (b.payments || []).some(function (p) { return p.disputedAt && p.disputeWon !== true; });
  }

  // Gracia: desde el primer fallo de la factura ABIERTA más antigua hasta +48 h. Los reintentos no la reinician.
  function grace(b, now) {
    var open = {};
    (b.failures || []).forEach(function (f) {
      if (f.resolvedAt && f.resolvedAt <= now) return;
      if (f.at > now) return;
      if (!(f.invoiceId in open) || f.at < open[f.invoiceId]) open[f.invoiceId] = f.at;
    });
    var starts = Object.keys(open).map(function (k) { return open[k]; });
    if (!starts.length) return null;
    var start = Math.min.apply(null, starts);
    return { start: start, until: start + GRACE_MS, expired: now >= start + GRACE_MS };
  }

  // ── ACCESO ─────────────────────────────────────────────────────────────────────────────────────
  // account = { billing, seat, purchases: [{ courseId, edition, refundedAt }], choices: [{ courseId, at, kind }],
  //             schedule: 'piloto' | 'original' }
  // Devuelve el estado completo que pinta la interfaz y aplica el servidor.
  function resolve(account, now, flags) {
    flags = flags || {};
    var b = account.billing || { known: false };
    var seat = account.seat || null;
    var out = {
      premium: false, state: 'free', founder: 'none', uncertain: false,
      grace: null, courses: {}, choices: { available: 0, used: 0, next: null, eligible: [] },
      schedule: null, banners: []
    };

    // Compras individuales: independientes de Premium. Un reembolso la retira; una disputa abierta la suspende
    // sólo a ella (si se gana, vuelve).
    (account.purchases || []).forEach(function (p) {
      if (p.refundedAt) return;
      if (p.disputedAt && p.disputeWon !== true) return;
      out.courses[p.courseId] = { via: 'purchase', edition: p.edition || 1, archived: !!p.archived };
    });

    if (b.known === false) {
      // Sin lectura fiable del cobro: no se concede nada nuevo y no se quita nada. Se muestra lo ya comprado.
      out.uncertain = true; out.state = 'uncertain';
      out.banners.push('checking_payment');
      return out;
    }

    var st = b.status;
    var g = grace(b, now);
    out.grace = g;
    var inPeriod = num(b.periodEnd) == null || now < b.periodEnd;
    var trialing = st === 'trialing' && (num(b.trialEnd) == null || now < b.trialEnd);
    var paidActive = st === 'active' && inPeriod;
    // Renovación vencida sin noticia del cobro (webhook tardío): ni se corta ni se concede nada nuevo.
    // Pasado el mismo margen de 48 h sin noticia, deja de ser Premium (la hora efectiva manda, no el evento).
    var renewalPending = st === 'active' && !inPeriod && !b.cancelAtPeriodEnd && !g &&
                         now < b.periodEnd + GRACE_MS;
    var pastDueInGrace = (st === 'past_due' || st === 'unpaid') && g && !g.expired;
    var disputed = openDispute(b);

    out.premium = !disputed && (trialing || paidActive || renewalPending || !!pastDueInGrace);
    if (g && !g.expired && out.premium) out.banners.push('payment_failed');
    if (renewalPending) out.banners.push('checking_payment');
    if (b.cancelAtPeriodEnd && out.premium) out.banners.push('ends_at_period_end');

    var fp = firstPaymentAt(b);
    // Plaza: estado del libro + lo que dice el cobro.
    if (seat) {
      if (seat.status === 'lost') out.founder = 'lost';
      else if (disputed && (seat.status === 'confirmed' || seat.status === 'reserved')) out.founder = 'suspended';
      else if (seat.status === 'confirmed') out.founder = out.premium ? 'confirmed' : 'ending';
      else if (seat.status === 'reserved') out.founder = out.premium ? 'reserved' : 'released';   // nunca fue fundador
      else if (seat.status === 'previo') out.founder = out.premium ? 'previo' : 'ending';
    }

    // Disputa abierta: se suspende el derecho afectado (Premium y plaza) sin perder la plaza; si se gana, vuelve.
    if (out.founder === 'suspended') { out.state = 'disputed'; return finishPurchasesOnly(out); }

    if (!out.premium) {
      out.state = out.founder === 'lost' || out.founder === 'ending' ? 'former_founder' : 'free';
      return finishPurchasesOnly(out);
    }

    if (out.founder === 'lost') { out.state = 'premium_former_founder'; return finishPurchasesOnly(out); }
    if (out.founder === 'none') { out.state = trialing ? 'trial_no_seat' : 'premium_no_seat'; return finishPurchasesOnly(out); }

    // Calendario fijado en la cuenta: el de la plaza manda (nunca se mezcla).
    var schedKey = account.schedule || seat.schedule || (flags.trialCourse ? 'piloto' : 'original');
    var sched = SCHEDULES[schedKey] || SCHEDULES.original;
    out.schedule = schedKey;

    var anchor = seat.firstPaymentAt || fp;    // el primer pago fija el calendario; cambiar de plan no lo mueve
    var credits = 0, next = null;
    var trialAllowed = sched.trialChoices > 0 && (seat.status === 'reserved' || seat.status === 'confirmed');
    if (trialAllowed) credits += sched.trialChoices;
    if (anchor != null && seat.status === 'confirmed') {
      sched.offsets.forEach(function (d) {
        var t = anchor + d * DAY;
        if (t <= now) credits++;
        else if (next == null) next = t;
      });
    }

    var chosen = (account.choices || []).filter(function (c) { return c.at <= now; });
    chosen.forEach(function (c) { if (!out.courses[c.courseId]) out.courses[c.courseId] = { via: c.kind === 'trial' ? 'trial' : 'founder' }; });

    // Gracia o renovación sin confirmar: se conserva lo ya abierto, pero no se abre nada nuevo.
    var canChoose = !(g && !g.expired) && !renewalPending;
    if (seat.status === 'reserved') {
      // En prueba sólo vale la elección de iniciación (si el piloto está encendido).
      credits = trialAllowed ? sched.trialChoices : 0;
    }
    out.choices.used = chosen.length;
    out.choices.available = canChoose ? Math.max(0, credits - chosen.length) : 0;
    out.choices.next = next;
    out.choices.eligible = eligibleCourses(out, seat.status === 'reserved' && trialAllowed);

    out.state = seat.status === 'reserved' ? 'trial_reserved' : (out.founder === 'previo' ? 'previo' : 'founder');
    return out;
  }

  function finishPurchasesOnly(out) {
    out.choices.available = 0;
    out.choices.eligible = [];
    return out;
  }

  // Cursos que puede elegir: nunca uno que ya tiene (comprado o elegido). En la prueba, sólo iniciación;
  // si ya posee los dos de iniciación, cualquier otro que no tenga.
  function eligibleCourses(out, trialOnly) {
    var notOwned = COURSE_IDS.filter(function (id) { return !out.courses[id]; });
    if (!trialOnly) return notOwned;
    var init = notOwned.filter(function (id) { return byId(id).initiation; });
    return init.length ? init : notOwned;
  }

  function byId(id) { for (var i = 0; i < CATALOG.length; i++) if (CATALOG[i].id === id) return CATALOG[i]; return null; }

  // Aplica una elección validándola contra el estado resuelto (el servidor hace lo mismo antes de escribir).
  function choose(account, courseId, now, flags) {
    var r = resolve(account, now, flags);
    if (r.uncertain) return { ok: false, reason: 'uncertain' };
    if (r.choices.available < 1) return { ok: false, reason: 'no_choice_available' };
    if (r.choices.eligible.indexOf(courseId) === -1) return { ok: false, reason: r.courses[courseId] ? 'already_owned' : 'not_eligible' };
    var kind = r.state === 'trial_reserved' ? 'trial' : 'founder';
    var next = (account.choices || []).concat([{ courseId: courseId, at: now, kind: kind }]);
    return { ok: true, account: Object.assign({}, account, { choices: next }), kind: kind };
  }

  // ── OFERTA ─────────────────────────────────────────────────────────────────────────────────────
  // «Más de 700 € en cursos» siempre que los precios fijados sumen más de 700 € (decisión de Rubén, 22-12:
  // se muestra aunque la compra individual no esté abierta). Un curso sin precio no infla el valor anunciado.
  function catalogTotal(catalog) { return (catalog || CATALOG).reduce(function (s, c) { return s + (typeof c.price === 'number' ? c.price : 0); }, 0); }

  function offerHeadline(opts) {
    opts = opts || {};
    var cat = opts.catalog || CATALOG;
    var total = catalogTotal(cat);
    if (total > 700) return { key: 'value', text: 'Más de 700 € en cursos', total: total };
    return { key: 'access', text: 'Acceso a todos los cursos de Aurix Academy', total: total };
  }

  // Invitación personal de 15 h (decisión de Rubén: escasez y cuenta atrás). Para que sea VERDAD:
  //   · el reloj empieza la PRIMERA vez que el servidor muestra la oferta a esa cuenta y no se reinicia
  //     (recargar, otro dispositivo o volver otro día no la renuevan);
  //   · al caducar, esa cuenta ya no puede reclamar la plaza por esta vía;
  //   · «Eres de los 20 primeros» sólo mientras la tanda esté abierta.
  var INVITE_MS = 15 * HOUR;          // decisión de Rubén (22-12): 15 horas
  // `hours` permite probar una ventana más agresiva (24 h…) sin tocar la regla; por defecto, 48 h.
  function invitation(firstSeenAt, now, ledgerState, hours) {
    var win = num(hours) != null && hours > 0 ? hours * HOUR : INVITE_MS;
    if (num(firstSeenAt) == null) return { open: ledgerState === 'open', until: null, remaining: win, first: true };
    var until = firstSeenAt + win;
    return { open: ledgerState === 'open' && now < until, until: until, remaining: Math.max(0, until - now), first: false };
  }

  // Invitación EMITIDA: su caducidad se congela al emitirse (`expiresAt`, hora del servidor) y no cambia aunque
  // después se cambie la duración configurada. `issued` = null → aún no emitida (no se ha visto la tarjeta);
  // `issued.expiresAt === null` → emitida sin caducidad (sin reloj).
  function invitationAt(issued, now, ledgerState) {
    var open = ledgerState === 'open';
    if (!issued) return { open: open, issued: false, until: null, remaining: null };
    if (issued.expiresAt === null) return { open: open, issued: true, until: null, remaining: null, noExpiry: true };
    return { open: open && now < issued.expiresAt, issued: true, until: issued.expiresAt, remaining: Math.max(0, issued.expiresAt - now) };
  }
  function issueInvitation(now, durationMinutes) {
    return { issuedAt: now, durationMinutes: durationMinutes == null ? null : durationMinutes,
             expiresAt: durationMinutes == null ? null : now + durationMinutes * 60000 };
  }

  // Plaza que se le ofrece: la siguiente libre de la tanda abierta («Plaza 5 de 20»). Es el número REAL de
  // ocupación (confirmadas, reservas y retenciones vigentes) + 1; sin cupo, no hay número que ofrecer.
  function seatOffer(L, now) {
    var cap = capacity(L), occ = occupancy(L, now).total, no = lowestFree(L, now);
    if (occ >= cap || no == null) return null;
    return { number: no, capacity: cap, remaining: cap - occ };
  }

  function cohortCopy(state) {
    if (state === 'open') return null;
    if (state === 'all_reserved') return 'Todas las plazas están reservadas por ahora';
    return 'Tanda completa. Premium sigue disponible sin Academy';
  }

  var api = {
    HOUR: HOUR, DAY: DAY, GRACE_MS: GRACE_MS, HOLD_MS: HOLD_MS,
    CATALOG: CATALOG, AVAILABLE: AVAILABLE, SCHEDULES: SCHEDULES, CAPACITIES: CAPACITIES,
    createLedger: createLedger, capacity: capacity, occupancy: occupancy, cohortState: cohortState,
    hold: hold, reserve: reserve, confirm: confirm, release: release, lose: lose,
    expireHolds: expireHolds, openNextTanda: openNextTanda, invite: invite, lowestFree: lowestFree,
    grace: grace, firstPaymentAt: firstPaymentAt,
    resolve: resolve, choose: choose,
    catalogTotal: catalogTotal, offerHeadline: offerHeadline, cohortCopy: cohortCopy,
    INVITE_MS: INVITE_MS, invitation: invitation, invitationAt: invitationAt, issueInvitation: issueInvitation, seatOffer: seatOffer
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AurixFounders = api;
})(typeof window !== 'undefined' ? window : this);

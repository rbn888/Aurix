// AUR-011 / AUR-013 / AUR-023 · Referencia en JS de public.founder_read_growth(). version 2 = db/aur011 (aplicada);
// version 3 = db/aur023 (preparada): añade la activación comparable y las tres señales del análisis.
// Misma definición, para probarla con datos FICTICIOS y compararla con la función ejecutada en PostgreSQL
// (scripts/mkt/pg/aur013-growth-pg-test.mjs). Fechas locales Europe/Madrid.
const DAY = 86400000, H168 = 168 * 3600000, MIN = 5;
const madridDate = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' }); // YYYY-MM-DD
const dnum = s => Math.round(Date.parse(s + 'T00:00:00Z') / DAY);
const dstr = n => new Date(n * DAY).toISOString().slice(0, 10);
const monday = s => { const n = dnum(s); return dstr(n - (new Date(n * DAY).getUTCDay() + 6) % 7); };
const frac = () => ({ num: 0, den: 0 });
// AUR-028 · los huecos de medición NO son constantes de código: son filas de public.aurix_measurement_gaps (medida
// 'activacion'), que la v3 lee en SQL y esta referencia recibe como entrada `huecos` ({ id, desde, hasta, motivo }; desde
// nulo = desde siempre, hasta nulo = abierto). Registrar una interrupción futura es un insert en esa tabla.
const isoMs = t => new Date(t).toISOString();

export function growthCohorts({ now, users = [], overrides = [], snapshots = [], events = [], subscriptions = [], payments = [], huecos = [], version = 2, recursos = false }) {
  const nowMs = Date.parse(now);
  // UNIVERSO COMERCIAL v1
  const interna = new Set(overrides.filter(o => o.reason === 'founder' || o.reason === 'qa').map(o => o.user_id));
  const cortesia = new Set(overrides.filter(o => o.reason === 'comp' && !interna.has(o.user_id)).map(o => o.user_id));
  const hoy = dnum(madridDate(nowMs));
  const retEv = events.filter(e => e.step === 'app_return');
  const desde = retEv.length ? Math.min(...retEv.map(e => dnum(madridDate(Date.parse(e.created_at))))) : null;
  const minT = (arr, uid) => { const t = arr.filter(x => x.user_id === uid).map(x => Date.parse(x.t)); return t.length ? Math.min(...t) : null; };
  const fpArr = snapshots.filter(s => s.asset_count > 0 && s.total_value_usd > 0).map(s => ({ user_id: s.user_id, t: s.ts }));
  const fiArr = events.filter(e => e.step === 'first_intel_shown').map(e => ({ user_id: e.user_id, t: e.created_at }));
  const trial = new Set(subscriptions.filter(s => s.provider === 'stripe' && s.trial_start).map(s => s.user_id));
  const paid = new Set(payments.filter(p => p.provider === 'stripe' && p.livemode && p.plan === 'premium' && p.amount_paid_cents > 0 && p.payment_intent_id).map(p => p.user_id));

  const u0 = users.filter(u => u.email_confirmed_at && !interna.has(u.id) && Date.parse(u.created_at) >= nowMs - 26 * 7 * DAY).map(u => {
    const a = u.raw_user_meta_data && u.raw_user_meta_data.acquisition;
    return { u, alta: dnum(madridDate(Date.parse(u.created_at))), cortesia: cortesia.has(u.id),
      canal: (a && a.channel) || 'desconocido',
      // AUR-030 · herramienta de entrada; un valor que no tiene forma de identificador del catálogo va a 'otras'.
      // Herramienta que la app aún no reconoce ⇒ canal 'external' + fuente 'herramientas', sin recurso.
      porHerramienta: !!a && (a.channel === 'herramientas' || (a.channel === 'external' && a.source === 'herramientas')),
      recurso: !a || a.resource == null ? 'sin_recurso' : /^[a-z0-9][a-z0-9-]{0,79}$/.test(a.resource) ? a.resource : 'otras', fuente0: a ? (a.source || 'sin_fuente') : 'desconocido', campana0: (a && a.campaign) || 'sin_campana' };
  });
  const nf = new Map(), nc = new Map();
  for (const r of u0) if (!r.cortesia) { nf.set(r.fuente0, (nf.get(r.fuente0) || 0) + 1); const k = r.fuente0 + '\u0000' + r.campana0; nc.set(k, (nc.get(k) || 0) + 1); }

  const groups = new Map(), porRecurso = new Map();
  for (const r of u0) {
    const fuente = (nf.get(r.fuente0) || 0) >= MIN ? r.fuente0 : 'otras';
    const semana = monday(dstr(r.alta)), key = [semana, r.canal, fuente].join('|');
    if (!groups.has(key)) groups.set(key, { semana, canal: r.canal, fuente, registrosConfirmados: 0, cortesia: 0, primeraPosicion: 0, analisisVisto: 0,
      activacion7d: frac(), ...(version >= 3 ? { activacionComparable: { sinCobertura: 0, ventanaParcial: 0, ventanaParcialActivadas: 0, inmaduras: 0, elegibles: 0, activadas: 0 }, analisis: { disponible: 0, mostrado: 0, abierto: 0 } } : {}), prueba: 0, primerCobro: 0, retornoD1: frac(), retornoD7: frac(), retornoD30: frac(), volvioPrimeros7: frac(), volvioPrimeros30: frac() });
    const g = groups.get(key);
    if (r.cortesia) { g.cortesia++; continue; }
    if (r.porHerramienta && !porRecurso.has(r.recurso)) porRecurso.set(r.recurso, { recurso: r.recurso, registrosConfirmados: 0, primeraPosicion: 0, analisisVisto: 0, activacionComparable: { elegibles: 0, activadas: 0 }, prueba: 0, primerCobro: 0 });
    const gr = r.porHerramienta ? porRecurso.get(r.recurso) : null;
    if (gr) gr.registrosConfirmados++;
    g.registrosConfirmados++;
    const created = Date.parse(r.u.created_at), fp = minT(fpArr, r.u.id), fi = minT(fiArr, r.u.id);
    if (fp != null) g.primeraPosicion++;
    if (fi != null) g.analisisVisto++;
    if (gr) { if (fp != null) gr.primeraPosicion++; if (fi != null) gr.analisisVisto++; if (trial.has(r.u.id)) gr.prueba++; if (paid.has(r.u.id)) gr.primerCobro++; }
    if (nowMs >= created + H168) { g.activacion7d.den++; if (fp != null && fi != null && fp <= created + H168 && fi <= created + H168) g.activacion7d.num++; }
    if (version >= 3) {
      const hs = huecos.map(h => ({ d: h.desde == null ? null : Date.parse(h.desde), h: h.hasta == null ? null : Date.parse(h.hasta) }));
      const cub = !hs.some(x => (x.d == null || created >= x.d) && (x.h == null || created < x.h));
      // La ventana [alta, alta + 168 h) se solapa con un hueco ⇒ ventana parcial (no comparable, aparte).
      const toca = hs.some(x => (x.d == null || x.d < created + H168) && (x.h == null || x.h > created));
      const madura = nowMs >= created + H168;
      const tp = fp, ti = fi; // primeras marcas
      const estricto = tp != null && ti != null && tp >= created && ti >= created && tp <= created + H168 && ti <= created + H168;
      const ac = g.activacionComparable;
      if (!cub) ac.sinCobertura++;
      else if (toca) { ac.ventanaParcial++; if (estricto) ac.ventanaParcialActivadas++; }
      else if (!madura) ac.inmaduras++; else { ac.elegibles++; if (estricto) ac.activadas++; if (gr) { gr.activacionComparable.elegibles++; if (estricto) gr.activacionComparable.activadas++; } }
      const has = st => events.some(e => e.user_id === r.u.id && st.includes(e.step));
      if (has(['first_intel_available'])) g.analisis.disponible++;
      if (fi != null) g.analisis.mostrado++;
      if (has(['first_intel_cta', 'first_intel_entered'])) g.analisis.abierto++;
    }
    if (trial.has(r.u.id)) g.prueba++;
    if (paid.has(r.u.id)) g.primerCobro++;
    const days = new Set(retEv.filter(e => e.user_id === r.u.id).map(e => dnum(madridDate(Date.parse(e.created_at)))));
    const edad = hoy - r.alta, elig = n => desde != null && r.alta >= desde && edad > n;
    const any = (a, b) => [...days].some(d => d >= a && d <= b);
    for (const [k, n, hit] of [['retornoD1', 1, () => days.has(r.alta + 1)], ['retornoD7', 7, () => days.has(r.alta + 7)], ['retornoD30', 30, () => days.has(r.alta + 30)],
      ['volvioPrimeros7', 7, () => any(r.alta + 1, r.alta + 7)], ['volvioPrimeros30', 30, () => any(r.alta + 1, r.alta + 30)]]) {
      if (elig(n)) { g[k].den++; if (hit()) g[k].num++; }
    }
  }
  const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const cohortes = [...groups.values()].sort((a, b) => cmpStr(b.semana, a.semana) || cmpStr(a.canal, b.canal) || cmpStr(a.fuente, b.fuente));
  const camp = new Map();
  for (const [k, n] of nc) {
    const [f0, c0] = k.split('\u0000');
    const fuente = (nf.get(f0) || 0) >= MIN ? f0 : 'otras', campana = n >= MIN ? c0 : 'otras', kk = fuente + '\u0000' + campana;
    camp.set(kk, (camp.get(kk) || 0) + n);
  }
  const campanas = [...camp].map(([k, registros]) => { const [fuente, campana] = k.split('\u0000'); return { fuente, campana, registros }; })
    .sort((a, b) => b.registros - a.registros || cmpStr(a.fuente, b.fuente) || cmpStr(a.campana, b.campana));
  if (version >= 3) {
    const ini = huecos.filter(h => h.desde == null && h.hasta != null).map(h => Date.parse(h.hasta));
    const activacionCoberturaDesde = ini.length ? isoMs(Math.max(...ini)) : null;
    const interrupciones = huecos.filter(h => h.desde != null).sort((a, b) => Date.parse(a.desde) - Date.parse(b.desde))
      .map(h => ({ id: h.id, motivo: h.motivo, desde: isoMs(h.desde), hasta: h.hasta == null ? null : isoMs(h.hasta) }));
    const out = { version: 3, activacionCoberturaDesde, interrupciones, zonaHoraria: 'Europe/Madrid', retornoMedidoDesde: desde == null ? null : dstr(desde), umbralMuestra: MIN, cohortes, campanas };
    // AUR-030 (db/aur030): mismo objeto + `recursos`, ordenado por registros y nombre.
    if (recursos) out.recursos = [...porRecurso.values()].sort((a, b) => b.registrosConfirmados - a.registrosConfirmados || cmpStr(a.recurso, b.recurso));
    return out;
  }
  return { version: 2, zonaHoraria: 'Europe/Madrid', retornoMedidoDesde: desde == null ? null : dstr(desde), umbralMuestra: MIN, cohortes, campanas };
}

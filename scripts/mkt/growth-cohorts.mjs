// AUR-011 · Referencia en JS de public.founder_read_growth() (db/aur011_founder_read_growth_1.sql).
// Misma definición, para probarla con datos FICTICIOS sin tocar la base. Fechas locales Europe/Madrid.
const DAY = 86400000;
const madridDate = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' }); // YYYY-MM-DD
const dnum = s => Math.round(Date.parse(s + 'T00:00:00Z') / DAY);
const monday = s => { const n = dnum(s); const wd = (new Date(n * DAY).getUTCDay() + 6) % 7; return new Date((n - wd) * DAY).toISOString().slice(0, 10); };
const frac = () => ({ num: 0, den: 0 });

export function growthCohorts({ now, users = [], overrides = [], snapshots = [], events = [], subscriptions = [], payments = [] }) {
  const ex = new Set(overrides.filter(o => o.reason === 'founder' || o.reason === 'qa').map(o => o.user_id));
  const comp = new Set(overrides.filter(o => o.reason === 'comp').map(o => o.user_id));
  const hoy = dnum(madridDate(now));
  const retEv = events.filter(e => e.step === 'app_return');
  const desde = retEv.length ? Math.min(...retEv.map(e => dnum(madridDate(e.created_at)))) : null;
  const min = (arr, uid) => { const t = arr.filter(x => x.user_id === uid).map(x => Date.parse(x.t)); return t.length ? Math.min(...t) : null; };
  const fpArr = snapshots.filter(s => s.asset_count > 0 && s.total_value_usd > 0).map(s => ({ user_id: s.user_id, t: s.ts }));
  const fiArr = events.filter(e => e.step === 'first_intel_shown').map(e => ({ user_id: e.user_id, t: e.created_at }));
  const trial = new Set(subscriptions.filter(s => s.provider === 'stripe' && s.trial_start).map(s => s.user_id));
  const paid = new Set(payments.filter(p => p.provider === 'stripe' && p.livemode && p.plan === 'premium' && p.amount_paid_cents > 0 && p.payment_intent_id).map(p => p.user_id));
  const groups = new Map();
  for (const u of users) {
    if (!u.email_confirmed_at || ex.has(u.id) || Date.parse(u.created_at) < Date.parse(now) - 26 * 7 * DAY) continue;
    const altaS = madridDate(u.created_at), alta = dnum(altaS), edad = hoy - alta;
    const canal = (u.acquisition && u.acquisition.channel) || 'desconocido';
    const key = monday(altaS) + '|' + canal;
    if (!groups.has(key)) groups.set(key, { semana: monday(altaS), canal, registrosConfirmados: 0, cortesia: 0, primeraPosicion: 0, analisisVisto: 0, activacion7d: frac(), prueba: 0, primerCobro: 0, retornoD1: frac(), retornoD7: frac(), retornoD30: frac() });
    const g = groups.get(key);
    if (comp.has(u.id)) { g.cortesia++; continue; }
    g.registrosConfirmados++;
    const fp = min(fpArr, u.id), fi = min(fiArr, u.id), lim = Date.parse(u.created_at) + 7 * DAY;
    if (fp != null) g.primeraPosicion++;
    if (fi != null) g.analisisVisto++;
    if (edad >= 7) { g.activacion7d.den++; if (fp != null && fi != null && fp <= lim && fi <= lim) g.activacion7d.num++; }
    if (trial.has(u.id)) g.prueba++;
    if (paid.has(u.id)) g.primerCobro++;
    const days = retEv.filter(e => e.user_id === u.id).map(e => dnum(madridDate(e.created_at)));
    if (desde != null && alta >= desde) for (const [k, n, hit] of [['retornoD1', 1, d => d === alta + 1], ['retornoD7', 7, d => d >= alta + 1 && d <= alta + 7], ['retornoD30', 30, d => d >= alta + 1 && d <= alta + 30]]) {
      if (edad >= n) { g[k].den++; if (days.some(hit)) g[k].num++; }
    }
  }
  const cohortes = [...groups.values()].sort((a, b) => (a.semana < b.semana ? 1 : a.semana > b.semana ? -1 : a.canal.localeCompare(b.canal)));
  return { zonaHoraria: 'Europe/Madrid', retornoMedidoDesde: desde == null ? null : new Date(desde * DAY).toISOString().slice(0, 10), cohortes };
}

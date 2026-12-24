import { chromium, webkit } from '/private/tmp/aurix-pw/node_modules/playwright-core/index.mjs';
import { readFileSync } from 'node:fs';
const R = new URL('../../', import.meta.url).pathname;
const eng = readFileSync(R + 'services/academy-founders-engine.js', 'utf8'), mod = readFileSync(R + 'founders-profile.js', 'utf8');
const D = 864e5, now = Date.parse('2026-12-23T12:00:00Z'), iso = t => new Date(t).toISOString();
const ST = {
  founder:  { seat: { status: 'confirmed', seatNo: 5, tanda: 1, schedule: 'piloto', firstPaymentAt: iso(now - 12*D) }, choices: [{course:'a'},{course:'b'},{course:'c'}], purchases: [], serverNow: iso(now) },
  pick:     { seat: { status: 'confirmed', seatNo: 7, tanda: 1, schedule: 'piloto', firstPaymentAt: iso(now - 15*D) }, choices: [{course:'a'}], purchases: [], serverNow: iso(now) },
  reserved: { seat: { status: 'reserved', seatNo: 3, tanda: 1, schedule: 'piloto', trialEnd: iso(now + 18*D) }, choices: [{course:'a'}], purchases: [], serverNow: iso(now) },
  lostPaid: { seat: { status: 'lost', seatNo: 9, tanda: 1, firstPaymentAt: iso(now - 90*D) }, choices: [], purchases: [], serverNow: iso(now) },
  lostTrial:{ seat: { status: 'lost', seatNo: 9, tanda: 1, firstPaymentAt: null }, choices: [], purchases: [], serverNow: iso(now) },
  invited:  { seat: { status: 'invited', seatNo: 4, tanda: 1 }, choices: [], purchases: [], serverNow: iso(now) },
  none:     { seat: null, choices: [], purchases: [], serverNow: iso(now) },
  error:    'ERR'
};
const html = `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body style="background:#040507;margin:0;padding:16px">
<div id="menuPanel"><div class="menu-identity"><span id="menuUserName">Rubén</span><span id="menuUserBadge"></span></div></div>
<button id="menuToggle">menu</button><section id="settingsSectionPlan"><div class="plan-card" id="planCardCurrent">PLAN</div></section></body>`;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FALLA', m); } };
for (const [bn, bt] of [['chromium', chromium], ['webkit', webkit]]) {
  const b = await bt.launch();
  for (const w of [390, 1280]) for (const [k, me] of Object.entries(ST)) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.setContent(html);
    await p.evaluate(({ me, sess }) => {
      window.AURIX_FOUNDERS_UI = true; let cb;
      window.supabaseClient = { auth: { getSession: async () => ({ data: { session: sess ? { user: { id: 'u' } } : null } }), onAuthStateChange: f => { cb = f; } },
        rpc: async () => me === 'ERR' ? ({ error: { message: 'x' } }) : ({ data: me }) };
      window.__fire = ev => cb && cb(ev);
    }, { me, sess: true });
    await p.addScriptTag({ content: eng }); await p.addScriptTag({ content: mod });
    await p.waitForTimeout(2800);
    const r = await p.evaluate(() => ({ tag: document.getElementById('fpTag')?.innerText.trim() || null, card: document.getElementById('fpCard')?.innerText || null,
      before: !!document.getElementById('fpCard') && document.getElementById('fpCard').nextElementSibling?.id === 'planCardCurrent',
      over: document.documentElement.scrollWidth > innerWidth, plan: document.getElementById('planCardCurrent').innerText,
      cr: document.getElementById('fpCard')?.getBoundingClientRect().right }));
    const tag = `${bn} ${w} ${k}`;
    ok(!errs.length, tag + ' errores ' + errs); ok(!r.over, tag + ' desborda'); ok(r.plan === 'PLAN', tag + ' tocó el plan');
    const txt = (r.tag || '') + ' ' + (r.card || '');
    ok(!/gratis|€|\d+ ?eur/i.test(txt), tag + ' cifra o gratis: ' + txt);
    if (k === 'founder') { ok(r.tag === 'Fundador nº 5', tag + ' tag ' + r.tag); ok(/Fundador nº 5/.test(r.card) && /3 de 10/.test(r.card) && /próximo curso se abre el 25 de diciembre/.test(r.card) && r.before, tag + ' card ' + r.card); }
    if (k === 'pick') ok(/1 de 10/.test(r.card) && /curso por elegir/.test(r.card), tag + ' pick ' + r.card);
    if (k === 'reserved') { ok(r.tag === 'Plaza de fundador nº 3 reservada', tag + ' tag ' + r.tag); ok(/nº 3 está reservada/.test(r.card) && /10 de enero/.test(r.card), tag + ' card ' + r.card); }
    if (k === 'lostPaid') { ok(!r.tag && /Fuiste fundador nº 9/.test(r.card), tag + ' lost ' + r.card); }
    if (['lostTrial', 'invited', 'none', 'error'].includes(k)) ok(!r.tag && !r.card, tag + ' pinta algo: ' + txt);
    if (k === 'founder' && w === 390) {
      await p.screenshot({ path: `/tmp/aurix-perfil-${bn}.png`, fullPage: true });
      await p.evaluate(() => window.__fire('SIGNED_OUT'));
      ok(!(await p.$('#fpTag')) && !(await p.$('#fpCard')), tag + ' no se borra al cerrar sesión');
    }
    await p.close();
  }
  await b.close();
}
console.log(fails ? `FALLOS: ${fails}` : 'TODO OK');

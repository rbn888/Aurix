'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-BILLING-GRACE-NOTICE-harness — aviso de las 48 h tras un cobro fallido
// ════════════════════════════════════════════════════════════════════════════
// Ejecuta el _aurixGraceNotice REAL de app.js con un DOM mínimo: sale sólo con past_due + Premium,
// dice la fecha que publica el servidor (valid_until) o ninguna, se cierra por margen y lleva al portal.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function fn(name){ const s='function '+name+'('; const i=src.indexOf(s); if(i<0)throw new Error('missing '+name);
  let k=src.indexOf('{',i),d=0; for(;k<src.length;k++){const c=src[k]; if(c==='{')d++; else if(c==='}'){d--; if(!d){k++;break;}}} return src.slice(i,k); }
function key(name, locale){ const block = src.slice(src.indexOf(locale)); const m = block.match(new RegExp('\\n\\s*' + name + ':\\s*([^\\n]*?),\\n')); if(!m) throw new Error('missing key '+name); return vm.runInNewContext('(' + m[1] + ')'); }

function el(tag){ const e = { tag, id: '', style: {}, attrs: {}, children: [], listeners: {}, textContent: '', disabled: false, parent: null,
  setAttribute(k, v){ this.attrs[k] = String(v); }, addEventListener(t, f){ this.listeners[t] = f; },
  append(...c){ c.forEach(x => { x.parent = this; this.children.push(x); }); }, appendChild(c){ this.append(c); return c; },
  remove(){ if (this.parent){ this.parent.children = this.parent.children.filter(x => x !== this); this.parent = null; } } };
  Object.defineProperty(e.style, 'cssText', { set(v){ this._css = v; }, get(){ return this._css; } }); return e; }
function mk(lang){
  const body = el('body'); const store = {}; let portal = 0;
  const T = { es: {}, en: {} };
  for (const k of ['pw_grace_until','pw_grace_soon','pw_grace_cta','pw_grace_close']) { T.es[k] = key(k, '\n    pw_past_due_note:  \'No hemos'); T.en[k] = key(k, '\n    pw_past_due_note:  "We couldn'); }
  const sb = { Date, Number, String, lang, _aurixEnt: null,
    t: (k) => T[lang][k],
    sessionStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    document: { body, getElementById: id => body.children.find(c => c.id === id) || null, createElement: el },
    _aurixBillingPortal: () => { portal++; return Promise.resolve(); } };
  vm.createContext(sb); vm.runInContext(fn('_aurixGraceNotice'), sb);
  return { sb, body, store, portals: () => portal,
    run(ent){ sb._aurixEnt = ent; vm.runInContext('_aurixGraceNotice()', sb); return body.children.find(c => c.id === 'aurixGraceNotice') || null; } };
}
const ent = (o) => Object.assign({ loaded: true, plan: 'premium', status: 'past_due', validUntil: null }, o);
const H = 36e5;
let pass = 0, fail = 0;
const ok = (n, c, x) => { c ? pass++ : fail++; console.log(`  ${c ? '✓' : '✗'} ${n}${!c && x !== undefined ? ' → ' + JSON.stringify(x) : ''}`); };
const text = (bar) => bar && bar.children[0].textContent;

const A = mk('es');
ok('G1 activo ⇒ sin aviso', A.run(ent({ status: 'active' })) === null);
ok('G2 past_due ya en Free (margen vencido) ⇒ sin aviso: ahí manda el panel', A.run(ent({ plan: 'free' })) === null);
ok('G3 sin lectura del servidor ⇒ sin aviso', A.run(ent({ loaded: false })) === null);
const until = new Date(Date.now() + 30 * H).toISOString();
const bar = A.run(ent({ validUntil: until }));
ok('G4 past_due con margen ⇒ aviso con la fecha del servidor', bar && /^No hemos podido cobrar tu último pago\. Actualízalo antes del [a-záé]+, \d+ de [a-z]+, a las \d\d:\d\d, para no perder Premium\.$/.test(text(bar)), text(bar));
ok('G5 no promete plaza de fundador (aplica a TODA suscripción)', bar && !/fundador/i.test(text(bar)));
ok('G6 repetir no duplica el aviso', (A.run(ent({ validUntil: until })), A.body.children.filter(c => c.id === 'aurixGraceNotice').length === 1));
bar.children[1].listeners.click();
ok('G7 el botón abre el portal, y un doble toque no lo abre dos veces', (bar.children[1].listeners.click(), A.portals() === 1));
bar.children[2].listeners.click();
ok('G8 cerrar lo quita y no vuelve en este margen', A.body.children.length === 0 && A.run(ent({ validUntil: until })) === null);
ok('G9 un margen nuevo sí vuelve a avisar', A.run(ent({ validUntil: new Date(Date.now() + 40 * H).toISOString() })) !== null);
ok('G10 al recuperar el pago el aviso se va', A.run(ent({ status: 'active', validUntil: null })) === null);
const B = mk('es');
const nb = B.run(ent({ validUntil: null }));
ok('G11 sin fecha del servidor ⇒ aviso sin fecha, nunca una inventada', text(nb) === 'No hemos podido cobrar tu último pago. Actualízalo cuanto antes para no perder Premium.', text(nb));
ok('G12 fecha ya pasada ⇒ sin aviso', mk('es').run(ent({ validUntil: new Date(Date.now() - H).toISOString() })) === null);
const E = mk('en').run(ent({ validUntil: until }));
ok('G13 en inglés', /^We couldn't take your last payment\. Update it before \w+ \d+ \w+ at \d\d:\d\d to keep Premium\.$/.test(text(E)), text(E));
ok('G14 es un aviso de estado accesible', bar.attrs.role === 'status' && bar.children[2].attrs['aria-label'] === 'Cerrar aviso');
console.log(`\n${pass} bien, ${fail} mal`);
process.exit(fail ? 1 : 0);

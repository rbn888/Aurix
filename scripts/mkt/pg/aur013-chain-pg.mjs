// AUR-013 · Cadena alta → base → consulta → Founder, sin tocar producción. Toma los metadatos de alta que
// produjo el navegador real en aur008-attribution-e2e.mjs (--json) y los inserta como ALTAS CONFIRMADAS en el
// PostgreSQL desechable (como haría Supabase Auth con options.data → raw_user_meta_data). Ejecuta
// founder_read_growth() como service_role y escribe la respuesta tal cual la publicaría /api/read/overview.
// Lo SIMULADO: el alta (no pasa por GoTrue ni por un correo). Uso: node aur013-chain-pg.mjs <attr.json> <salida.json>
import fs from 'node:fs';
import { pgEnv, load, uid } from './pg-env.mjs';
const [, , IN, OUT] = process.argv;
const seen = JSON.parse(fs.readFileSync(IN, 'utf8')).metadatos_de_alta;
const { db, log } = await pgEnv(['db/monetization_commercial_truth_1.sql', 'db/monetization_m04_billing_stripe_1.sql', 'db/billing_payments_1.sql',
  'db/billing_payment_breakdown_1.sql', 'db/funnel_events_1.sql', 'db/portfolio_snapshots_1.sql', 'db/aur011_founder_read_growth_1.sql']);
if (!log.every(l => l.startsWith('OK'))) { console.error(log.join('\n')); process.exit(1); }
const users = []; let i = 0;
const when = new Date(Date.now() - 10 * 86400000).toISOString();
// Cinco altas por caso para que las fuentes superen el umbral de baja muestra y se vean con nombre.
for (const [caso, meta] of Object.entries(seen)) for (let k = 0; k < 5; k++) users.push({ id: 'c' + (i++), created_at: when, email_confirmed_at: when, raw_user_meta_data: meta });
await load(db, { users });
let g; await db.transaction(async tx => { await tx.exec('set local role service_role'); g = (await tx.query('select public.founder_read_growth() as g')).rows[0].g; });
const body = { contract: 'aurix.read.v1', growth: g };
fs.writeFileSync(OUT, JSON.stringify(body, null, 1));
console.log(`altas insertadas: ${users.length} (${Object.keys(seen).length} casos × 5)`);
console.log(JSON.stringify(g.cohortes.map(c => [c.canal, c.fuente, c.registrosConfirmados])), JSON.stringify(g.campanas));

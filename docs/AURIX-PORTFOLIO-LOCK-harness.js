'use strict';
// AURIX-PORTFOLIO-LOCK-harness — AUR-004/006
// CONTRATO: la tabla heredada public.portfolio queda cerrada (sin políticas abiertas, sin permisos para anon ni
// authenticated, RLS activa) SIN borrar datos; la app no vuelve a usarla; y la comprobación de producción es de
// solo lectura y no toca filas.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const lock = fs.readFileSync(path.join(root, 'db', 'aur004_portfolio_legacy_lock.sql'), 'utf8');
const check = fs.readFileSync(path.join(root, 'db', 'aur006_portfolio_lock_check_readonly.sql'), 'utf8');
const code = ['app.js', 'login.html', 'index.html'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n')
  + fs.readdirSync(path.join(root, 'api'), { recursive: true }).filter(f => /\.m?js$/.test(f)).map(f => fs.readFileSync(path.join(root, 'api', f), 'utf8')).join('\n')
  + fs.readdirSync(path.join(root, 'supabase', 'functions'), { recursive: true }).filter(f => /\.ts$/.test(f)).map(f => fs.readFileSync(path.join(root, 'supabase', 'functions', f), 'utf8')).join('\n');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
const body = s => s.replace(/--.*$/gm, '');
console.log('AURIX-PORTFOLIO-LOCK\n');
ok('1 · el cierre quita la política abierta y los permisos de anon y authenticated', /drop policy if exists "allow all operations" on public\.portfolio/.test(lock) && /revoke all on public\.portfolio from anon, authenticated/.test(lock));
ok('2 · el cierre no borra datos', !/\b(delete\s+from|truncate|drop\s+table)\b/i.test(body(lock)));
ok('3 · el cierre se autoverifica dentro de la transacción', /begin;[\s\S]*raise exception[\s\S]*commit;/.test(body(lock)));
ok('4 · la app no usa la tabla heredada', !/from\(\s*['"]portfolio['"]\s*\)|\/rest\/v1\/portfolio\b/.test(code));
ok('5 · la comprobación de producción es de solo lectura y no toca filas', !/\b(insert\s+into|update\s+\S+\s+set|delete\s+from|drop\s+\w+|alter\s+\w+|grant\s+\w+|revoke\s+\w+|truncate)\b/i.test(body(check)) && !/from\s+public\.portfolio\b/i.test(body(check)));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

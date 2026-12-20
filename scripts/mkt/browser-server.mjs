// AUR-003 · Navegador limpio y VISIBLE (perfil temporal, sin sesiones) controlable paso a paso.
// Escribe el endpoint en el fichero indicado y se queda vivo hasta que se cierre.
import { createRequire } from 'module';
import fs from 'node:fs';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
const server = await chromium.launchServer({ headless: false, args: ['--window-size=1440,960'] });
fs.writeFileSync(process.argv[2], server.wsEndpoint());
console.log('listo', server.wsEndpoint());
await new Promise(() => {});

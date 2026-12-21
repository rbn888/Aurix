import { pgEnv } from './pg-env.mjs';
const { log, version } = await pgEnv(process.argv.slice(2));
console.log(version); console.log(log.join('\n'));

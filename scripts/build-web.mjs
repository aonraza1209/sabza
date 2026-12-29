// Builds the web app into dist/, with the database that this branch may use (build-env.js).
import { spawnSync } from 'node:child_process';

import { buildEnv } from './build-env.js';

const env = buildEnv(process.env);
if (env.WORKERS_CI) {
  if (!env.EXPO_PUBLIC_SUPABASE_URL) console.log('Building without a database');
  else if (env.WORKERS_CI_BRANCH === 'live') console.log('Building with the real database');
  else console.log('Building with the test database');
}
// --clear, because a kept cache could bring back the other database's address.
const steps = [
  ['node_modules/expo/bin/cli', 'export', '-p', 'web', '--clear'],
  ['scripts/build-sw.mjs'],
];
for (const step of steps) {
  const { status } = spawnSync(process.execPath, step, { env, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
}

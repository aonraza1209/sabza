// Builds the web app into dist/, with the database that this branch may use (build-env.js).
import { spawnSync } from 'node:child_process';

import { buildEnv } from './build-env.js';

const env = buildEnv(process.env);
if (env.WORKERS_CI) {
  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  console.log(`Branch ${env.WORKERS_CI_BRANCH} uses the database at ${url || '(none set up)'}`);
}
// --clear, because a kept cache could bring back the other database's address.
for (const command of ['expo export -p web --clear', 'node scripts/build-sw.mjs']) {
  const { status } = spawnSync(command, { env, shell: true, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
}

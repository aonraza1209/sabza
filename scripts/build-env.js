// Which database a web build talks to. Cloudflare builds `live` for the real app and every other
// branch as a preview. A preview must never reach the real plants, so it gets the test project,
// or no database at all when that isn't set up.
const LIVE_BRANCH = 'live';

/** @param {Record<string, string | undefined>} vars */
function buildEnv(vars) {
  const { TEST_SUPABASE_URL, TEST_SUPABASE_PUBLISHABLE_KEY, ...rest } = vars;
  // Outside Cloudflare (a computer, GitHub's checks) the values given are already the right ones.
  if (!vars.WORKERS_CI || vars.WORKERS_CI_BRANCH === LIVE_BRANCH) return rest;
  const ready = !!TEST_SUPABASE_URL && !!TEST_SUPABASE_PUBLISHABLE_KEY;
  // Empty, not left out: Expo fills in anything left out from a .env file.
  return {
    ...rest,
    EXPO_PUBLIC_APP_ENV: 'test',
    EXPO_PUBLIC_SUPABASE_URL: ready ? TEST_SUPABASE_URL : '',
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: ready ? TEST_SUPABASE_PUBLISHABLE_KEY : '',
  };
}

module.exports = { buildEnv };

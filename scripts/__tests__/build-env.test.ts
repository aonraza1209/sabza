import { describe, expect, it } from '@jest/globals';

import { buildEnv } from '../build-env';

const real = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://real.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'real-key',
};
const test = {
  TEST_SUPABASE_URL: 'https://test.supabase.co',
  TEST_SUPABASE_PUBLISHABLE_KEY: 'test-key',
};
const on = (branch: string) => ({ WORKERS_CI: '1', WORKERS_CI_BRANCH: branch });

describe('buildEnv', () => {
  it('keeps the real database for the live branch', () => {
    expect(buildEnv({ ...real, ...test, ...on('live') })).toEqual({ ...real, ...on('live') });
  });

  it.each(['main', 'feat/live', 'live-2'])(
    'gives the preview of %s the test database',
    (branch) => {
      expect(buildEnv({ ...real, ...test, ...on(branch) })).toMatchObject({
        EXPO_PUBLIC_APP_ENV: 'test',
        EXPO_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'test-key',
      });
    },
  );

  it('gives a preview no database when the test project is missing or half set up', () => {
    for (const some of [{}, { TEST_SUPABASE_URL: 'https://test.supabase.co' }]) {
      const env = buildEnv({ ...real, ...some, ...on('main') });
      expect(env.EXPO_PUBLIC_SUPABASE_URL).toBe('');
      expect(env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY).toBe('');
    }
  });

  it('changes nothing outside Cloudflare', () => {
    expect(buildEnv(real)).toEqual(real);
  });
});

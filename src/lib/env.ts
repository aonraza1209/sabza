import { z } from 'zod';

// Only public values may live in EXPO_PUBLIC_* variables: they ship in the browser bundle.
// Never put a service-role key, secret key or provider API key here.
const schema = z.object({
  EXPO_PUBLIC_APP_ENV: z.enum(['dev', 'test', 'prod']).default('dev'),
  EXPO_PUBLIC_SUPABASE_URL: z.url().optional(),
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  EXPO_PUBLIC_TURNSTILE_SITE_KEY: z.string().optional(),
});

export const env = schema.parse({
  EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
  // Empty in a preview that has no database (scripts/build-env.js).
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL || undefined,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || undefined,
  EXPO_PUBLIC_TURNSTILE_SITE_KEY: process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY,
});

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from './env';

// The one Supabase client. Screens never call Supabase directly: go through src/lib/data/.
// Null until the environment is configured, so the shell still runs without a backend.
export const supabase: SupabaseClient | null =
  env.EXPO_PUBLIC_SUPABASE_URL && env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
    : null;

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { readEmailLink } from './auth/link';
import { env } from './env';

const web = Platform.OS === 'web' && typeof window !== 'undefined';

/** Read before Supabase starts, because Supabase removes it from the address. */
export const emailLink = web ? readEmailLink(window.location.hash) : null;

// The one Supabase client. Screens never call Supabase directly: go through src/lib/.
// Null until the environment is configured, so the shell still runs without a backend.
export const supabase: SupabaseClient | null =
  env.EXPO_PUBLIC_SUPABASE_URL && env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
        // Implicit, so an email link also works when it opens in another browser than the one
        // used to sign up. That is common on phones.
        auth: { flowType: 'implicit' },
      })
    : null;

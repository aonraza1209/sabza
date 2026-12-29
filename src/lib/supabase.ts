import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { isForAnother, readEmailLink } from './auth/link';
import { env } from './env';

const web = Platform.OS === 'web' && typeof window !== 'undefined';

/** Supabase's own name for the login it keeps. */
export const LOGIN_KEY = /^sb-.+-auth-token$/;
function savedLogin(): string | null {
  try {
    const key = Object.keys(localStorage).find((k) => LOGIN_KEY.test(k));
    return key ? localStorage.getItem(key) : null;
  } catch {
    return null; // storage is blocked
  }
}

// A link never replaces the account that is logged in here.
const forAnother = web && isForAnother(window.location.hash, savedLogin());

/** Read before Supabase starts, because Supabase removes it from the address. */
export const emailLink = forAnother
  ? { error: 'other_account' }
  : web
    ? readEmailLink(window.location.hash)
    : null;

// The one Supabase client. Screens never call Supabase directly: go through src/lib/.
// Null until the environment is configured, so the shell still runs without a backend.
export const supabase: SupabaseClient | null =
  env.EXPO_PUBLIC_SUPABASE_URL && env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
        // Implicit, so an email link also works when it opens in another browser than the one
        // used to sign up. That is common on phones.
        auth: { flowType: 'implicit', detectSessionInUrl: !forAnother },
      })
    : null;

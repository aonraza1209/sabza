// What the account screens can do. Each returns null, or a failure to show.
import { deviceTimeZone } from './timeZone';
import { supabase } from '@/lib/supabase';
import type { AuthFailure } from './messages';

type Outcome = Promise<AuthFailure | null>;

const missing: AuthFailure = { code: 'not_configured' };
const here = (path: string) => `${window.location.origin}${path}`;

export async function logIn(email: string, password: string): Outcome {
  if (!supabase) return missing;
  return (await supabase.auth.signInWithPassword({ email, password })).error;
}

/** Says nothing about whether the address already has an account: Supabase answers the same. */
export async function signUp(email: string, password: string): Outcome {
  if (!supabase) return missing;
  const options = { emailRedirectTo: here('/') };
  return (await supabase.auth.signUp({ email, password, options })).error;
}

export async function resendConfirmation(email: string): Outcome {
  if (!supabase) return missing;
  const options = { emailRedirectTo: here('/') };
  return (await supabase.auth.resend({ type: 'signup', email, options })).error;
}

export async function sendPasswordReset(email: string): Outcome {
  if (!supabase) return missing;
  return (await supabase.auth.resetPasswordForEmail(email, { redirectTo: here('/new-password') }))
    .error;
}

export async function setNewPassword(password: string): Outcome {
  if (!supabase) return missing;
  return (await supabase.auth.updateUser({ password })).error;
}

export async function createHousehold(name: string): Outcome {
  if (!supabase) return missing;
  const { error, status } = await supabase.rpc('create_org', {
    p_name: name,
    p_time_zone: deviceTimeZone(),
  });
  return error ? { code: error.code, status } : null;
}

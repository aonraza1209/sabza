// The part of the address after # when someone opens a link from an email.
export type EmailLink = { type: 'recovery' | 'other' } | { error: string } | null;

export function readEmailLink(hash: string): EmailLink {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (params.has('error')) return { error: params.get('error_code') ?? 'unknown' };
  if (!params.has('access_token')) return null;
  return { type: params.get('type') === 'recovery' ? 'recovery' : 'other' };
}

/** The account a login token is for. Null when it can't be read. */
function accountOf(token: string): string | null {
  try {
    const claims = token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const { sub } = JSON.parse(atob(claims));
    return typeof sub === 'string' ? sub : null;
  } catch {
    return null;
  }
}

/**
 * Whether a link would replace the login on this device with another account's.
 * `saved` is what Supabase keeps in this browser's storage, or null when nobody is logged in.
 */
export function isForAnother(hash: string, saved: string | null): boolean {
  const token = new URLSearchParams(hash.replace(/^#/, '')).get('access_token');
  if (!token || !saved) return false;
  try {
    const here = JSON.parse(saved)?.user?.id;
    return typeof here === 'string' && accountOf(token) !== here;
  } catch {
    return false; // not a login
  }
}

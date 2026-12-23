// The part of the address after # when someone opens a link from an email.
export type EmailLink = { type: 'recovery' | 'other' } | { error: string } | null;

export function readEmailLink(hash: string): EmailLink {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (params.has('error')) return { error: params.get('error_code') ?? 'unknown' };
  if (!params.has('access_token')) return null;
  return { type: params.get('type') === 'recovery' ? 'recovery' : 'other' };
}

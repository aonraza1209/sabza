// Has this password appeared in a data leak? Supabase only checks that on its paid plan.
const TIMEOUT_MS = 3000;

/** `list` has one "rest of the hash:times seen" on each line. */
export const isListed = (list: string, rest: string) =>
  list.split('\n').some((line) => {
    const [hash, times] = line.trim().split(':');
    return hash === rest && Number(times) > 0;
  });

/**
 * Asks Pwned Passwords. Only the first 5 characters of the password's hash leave the device, which
 * hundreds of other passwords share. When it can't be asked, the password is allowed.
 */
export async function isLeaked(password: string): Promise<boolean> {
  try {
    const bytes = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password));
    const hash = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    const reply = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      referrerPolicy: 'no-referrer',
    });
    return reply.ok && isListed(await reply.text(), hash.slice(5));
  } catch {
    return false;
  }
}

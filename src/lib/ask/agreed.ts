// Whether this person has read, on this device, where what they send to the AI goes.
/** Questions go to Anthropic. Photos of new plants go to Pl@ntNet too, so they have a notice of their own. */
type What = 'ask' | 'new-plant';
const key = (what: What, userId: string) => `sabza-${what}-agreed-${userId}`;

export function hasAgreed(what: What, userId: string): boolean {
  try {
    return localStorage.getItem(key(what, userId)) === '1';
  } catch {
    return false; // storage is blocked: show the notice again
  }
}

export function agree(what: What, userId: string): void {
  try {
    localStorage.setItem(key(what, userId), '1');
  } catch {
    // It is shown again next time.
  }
}

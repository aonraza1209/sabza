// Whether this person has read, on this device, where their questions go.
const key = (userId: string) => `sabza-ask-agreed-${userId}`;

export function hasAgreed(userId: string): boolean {
  try {
    return localStorage.getItem(key(userId)) === '1';
  } catch {
    return false; // storage is blocked: show the notice again
  }
}

export function agree(userId: string): void {
  try {
    localStorage.setItem(key(userId), '1');
  } catch {
    // It is shown again next time.
  }
}

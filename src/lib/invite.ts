// The invitation someone arrived with. Kept on this device while they sign up or log in.
const KEPT = 'sabza-invitation';

export const isToken = (text: unknown): text is string =>
  typeof text === 'string' && /^[0-9a-f]{64}$/.test(text);

export const joinPath = (token: string) => `/join?i=${token}`;

export const invite = {
  read(): string | null {
    try {
      const token = localStorage.getItem(KEPT);
      return isToken(token) ? token : null;
    } catch {
      return null;
    }
  },
  keep(token: string) {
    try {
      localStorage.setItem(KEPT, token);
    } catch {
      // Storage is blocked: the link in the email still carries it.
    }
  },
  forget() {
    try {
      localStorage.removeItem(KEPT);
    } catch {
      // Nothing was kept.
    }
  },
};

/**
 * Where someone starts once they are signed in. It goes in the email that confirms an account,
 * because phones often open that in another browser than the one that has the invitation.
 */
export function startPath(): string {
  const token = invite.read();
  return token ? joinPath(token) : '/';
}

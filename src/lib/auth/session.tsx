// Who is signed in, and which household they are in. The root layout picks screens from `status`.
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import type { SupabaseClient } from '@supabase/supabase-js';
import { clearHousehold, forgetHousehold } from '@/lib/data/storage';
import { emailLink, LOGIN_KEY, supabase } from '@/lib/supabase';
import { isOffline, type AuthFailure } from './messages';

export interface Home {
  userId: string;
  email: string;
  orgId: string;
  name: string;
  timeZone: string;
}
export type Session =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'new-password' }
  | { status: 'no-household'; email: string }
  | { status: 'ready'; home: Home }
  | { status: 'failed' };

const REMEMBERED = 'sabza-home';

// Lets the app open offline. Holds no password or token.
const remembered = {
  read(): Home | null {
    try {
      return JSON.parse(localStorage.getItem(REMEMBERED) ?? 'null');
    } catch {
      return null;
    }
  },
  write(home: Home | null) {
    try {
      if (home) localStorage.setItem(REMEMBERED, JSON.stringify(home));
      else localStorage.removeItem(REMEMBERED);
    } catch {
      // Storage is blocked: the app still works, but not offline.
    }
  },
};

/**
 * Someone who was signed in opens straight to their household, and the login is checked behind it.
 * Offline, Supabase tries for half a minute to renew a login before it answers.
 */
function startingPoint(): Session {
  if (!supabase) return { status: 'failed' };
  const home = emailLink ? null : remembered.read();
  try {
    const signedIn = Object.keys(localStorage).some((key) => LOGIN_KEY.test(key));
    if (home && signedIn) return { status: 'ready', home };
  } catch {
    // Storage is blocked: ask Supabase instead.
  }
  return { status: 'loading' };
}

async function findHome(client: SupabaseClient, userId: string, email: string): Promise<Session> {
  const known = remembered.read();
  const { data, error } = await client
    .from('memberships')
    .select('org_id, orgs(name, time_zone)')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('created_at')
    .limit(1);
  if (error) return known?.userId === userId ? { status: 'ready', home: known } : { status: 'failed' }; // prettier-ignore
  const row = data[0] as unknown as
    { org_id: string; orgs: { name: string; time_zone: string } } | undefined;
  // They left or were removed: this device must not keep that household's plants.
  if (known?.userId === userId && known.orgId !== row?.org_id) {
    remembered.write(null);
    forgetHousehold(userId, known.orgId);
  }
  if (!row) return { status: 'no-household', email };
  const home = { userId, email, orgId: row.org_id, name: row.orgs.name, timeZone: row.orgs.time_zone }; // prettier-ignore
  remembered.write(home);
  return { status: 'ready', home };
}

/** Nobody is logged in here any more, perhaps because the login was ended from another device. */
let ending = Promise.resolve();
function endLogin(): Promise<void> {
  const home = remembered.read();
  remembered.write(null);
  // Supabase can say so twice. The second time waits for the first.
  if (home) ending = clearHousehold(home);
  return ending;
}

interface SessionValue {
  session: Session;
  /** Why the last email link didn't work, if it didn't. */
  linkError: string | null;
  reload: () => Promise<void>;
  signOut: () => Promise<void>;
}
const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession needs SessionProvider');
  return value;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session>(startingPoint);

  const current = useRef(session.status);
  useEffect(() => {
    current.current = session.status;
  }, [session.status]);

  const reload = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.auth.getSession();
    if (data.session) {
      const { id, email = '' } = data.session.user;
      setSession(await findHome(supabase, id, email));
      return;
    }
    // Offline with an expired session: Supabase can't renew it, but the person is still signed in.
    const known = error && isOffline(error as AuthFailure) ? remembered.read() : null;
    if (known) return setSession({ status: 'ready', home: known });
    await endLogin();
    setSession({ status: 'signed-out' });
  }, []);

  useEffect(() => {
    // Supabase does this for the links it uses. The router first puts the address back.
    if (emailLink && 'error' in emailLink && emailLink.error === 'other_account')
      setTimeout(() => (window.location.hash = ''), 0);
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      // Supabase waits for this callback, so calling it back in here would lock up.
      setTimeout(() => {
        if (event === 'PASSWORD_RECOVERY') setSession({ status: 'new-password' });
        else if (event === 'SIGNED_OUT') {
          void endLogin().then(() => setSession({ status: 'signed-out' }));
        } else if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
          // Coming back to the tab repeats SIGNED_IN: don't reload what is already open.
          const open = current.current !== 'loading' && current.current !== 'signed-out';
          if (event === 'SIGNED_IN' && open) return;
          if (emailLink && 'type' in emailLink && emailLink.type === 'recovery')
            setSession({ status: 'new-password' });
          else void reload();
        }
      }, 0);
    });
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') void supabase?.auth.startAutoRefresh();
      else void supabase?.auth.stopAutoRefresh();
    });
    return () => {
      data.subscription.unsubscribe();
      app.remove();
    };
  }, [reload]);

  const signOut = useCallback(async () => {
    remembered.write(null);
    // This device only, so signing out on a laptop leaves the phone signed in.
    await supabase?.auth.signOut({ scope: 'local' });
    setSession({ status: 'signed-out' });
  }, []);

  const linkError = emailLink && 'error' in emailLink ? emailLink.error : null;
  const value = useMemo(
    () => ({ session, linkError, reload, signOut }),
    [session, linkError, reload, signOut],
  );
  return <SessionContext value={value}>{children}</SessionContext>;
}

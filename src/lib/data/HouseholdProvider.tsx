// Opens the signed-in household's data for the screens below it.
import { createContext, use, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import type { Home } from '@/lib/auth/session';
import { supabase } from '@/lib/supabase';
import { openHousehold, type HouseholdStore } from './household';
import { deviceStorage } from './storage';

const HouseholdContext = createContext<HouseholdStore | null>(null);

export function useHousehold(): HouseholdStore {
  const store = use(HouseholdContext);
  if (!store) throw new Error('useHousehold needs HouseholdProvider');
  return store;
}

export function HouseholdProvider({
  home: { userId, orgId, timeZone },
  children,
}: PropsWithChildren<{ home: Home }>) {
  const store = useMemo(() => {
    if (!supabase) throw new Error('Supabase is not configured');
    const persistPlugin = deviceStorage(userId, orgId);
    return openHousehold({ client: supabase, orgId, timeZone, persistPlugin });
  }, [userId, orgId, timeZone]);
  const [ready, setReady] = useState<HouseholdStore | null>(null);

  useEffect(() => {
    let current = true;
    void store.ready().then(() => current && setReady(store));
    // Pick up other devices' changes when the app comes back to the front.
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') void store.refresh();
    });
    return () => {
      current = false;
      app.remove();
    };
  }, [store]);

  if (ready !== store) return null;
  return <HouseholdContext value={store}>{children}</HouseholdContext>;
}

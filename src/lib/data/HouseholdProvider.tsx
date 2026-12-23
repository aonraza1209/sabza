// Opens the signed-in household's data for the screens below it.
import { createContext, use, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import type { Home } from '@/lib/auth/session';
import { supabase } from '@/lib/supabase';
import { useSay } from '@/ui/Messages';
import { openHousehold, type HouseholdStore } from './household';
import { openPhotos } from './photos';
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
  const say = useSay();
  const store = useMemo(() => {
    if (!supabase) throw new Error('Supabase is not configured');
    const persistPlugin = deviceStorage(userId, orgId);
    const photos = openPhotos({
      client: supabase,
      userId,
      orgId,
      onRefused: (path) => {
        const plant = household.plants().find((p) => p.main_photo_path === path);
        if (plant) household.updatePlant(plant.id, { main_photo_path: null });
        say('A photo couldn’t be saved, so it was removed. Try adding it again.');
      },
    });
    const household = openHousehold({
      client: supabase,
      orgId,
      timeZone,
      persistPlugin,
      photos,
      onRefused: () => say('A change couldn’t be saved, so it was undone. Try again.'),
    });
    return household;
  }, [userId, orgId, timeZone, say]);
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

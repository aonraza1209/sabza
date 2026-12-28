// Opens the signed-in household's data for the screens below it.
import { createContext, use, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import type { Home } from '@/lib/auth/session';
import { supabase } from '@/lib/supabase';
import { useSay } from '@/ui/Messages';
import { Page } from '@/ui/Page';
import { Text } from '@/ui/Text';
import { openHousehold, type HouseholdStore } from './household';
import { openPhotos } from './photos';
import { deviceStorage, setOpenHousehold } from './storage';

/** Opening takes milliseconds, unless another tab still has the previous version open. */
const STUCK_MS = 4000;

const HouseholdContext = createContext<HouseholdStore | null>(null);

export function useHousehold(): HouseholdStore {
  const store = use(HouseholdContext);
  if (!store) throw new Error('useHousehold needs HouseholdProvider');
  return store;
}

const UserContext = createContext('');
/** The signed-in person's id. */
export const useUserId = () => use(UserContext);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new time zone is set below, so unsent changes stay in one place
  }, [userId, orgId, say]);
  useEffect(() => store.setTimeZone(timeZone), [store, timeZone]);
  useEffect(
    () =>
      setOpenHousehold({
        userId,
        orgId,
        clear: async () => {
          await store.ready();
          // Changes the server doesn't have yet are kept, and sent when this person logs in again.
          if (!store.unsent()) await store.clearDevice();
        },
      }),
    [store, userId, orgId],
  );
  const [ready, setReady] = useState<HouseholdStore | null>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    let current = true;
    const slow = setTimeout(() => setStuck(true), STUCK_MS);
    void store.ready().then(() => current && setReady(store));
    // Pick up other devices' changes when the app comes back to the front.
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') void store.refresh();
    });
    return () => {
      current = false;
      clearTimeout(slow);
      app.remove();
    };
  }, [store]);

  if (ready !== store)
    return stuck ? (
      <Page>
        <Text role="alert">
          Sabza was updated. Close its other tabs and windows, and it will open here.
        </Text>
      </Page>
    ) : null;
  return (
    <UserContext value={userId}>
      <HouseholdContext value={store}>{children}</HouseholdContext>
    </UserContext>
  );
}

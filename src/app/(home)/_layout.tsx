import { isDue } from '@core';
import { useSelector } from '@legendapp/state/react';
import { Slot, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Only } from '@/lib/auth/Only';
import { authMessage } from '@/lib/auth/messages';
import { useSession } from '@/lib/auth/session';
import { LogCareForm } from '@/lib/care/LogCareForm';
import { HouseholdProvider, useHousehold } from '@/lib/data/HouseholdProvider';
import { useToday } from '@/lib/data/useToday';
import { Frame } from '@/ui/Frame';
import { Messages, useSay } from '@/ui/Messages';

export default function HomeLayout() {
  const { session } = useSession();
  return (
    <Only when="ready">
      {session.status === 'ready' && (
        <Messages>
          <HouseholdProvider home={session.home}>
            <Framed />
          </HouseholdProvider>
        </Messages>
      )}
    </Only>
  );
}

function Framed() {
  const store = useHousehold();
  const { linkError } = useSession();
  const say = useSay();
  useEffect(() => {
    if (linkError === 'other_account') say(authMessage({ code: linkError }));
  }, [linkError, say]);
  useToday();
  const due = useSelector(() => store.care().filter(isDue).length);
  // Without current plants there is nothing to log care for.
  const current = useSelector(() =>
    store.waiting()
      ? []
      : store
          .plants()
          .filter((p) => !p.archived_at)
          .map((p) => p.id),
  );
  const open = usePathname().split('/plants/')[1];
  const plantId = current.find((id) => id === open);
  const [logging, setLogging] = useState(false);
  return (
    <>
      <Frame due={due} onLog={current.length ? () => setLogging(true) : undefined}>
        <Slot />
      </Frame>
      {logging && (
        <LogCareForm {...(plantId ? { plantId } : {})} onClose={() => setLogging(false)} />
      )}
    </>
  );
}

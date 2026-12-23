import { isDue } from '@core';
import { useSelector } from '@legendapp/state/react';
import { Slot } from 'expo-router';
import { Only } from '@/lib/auth/Only';
import { useSession } from '@/lib/auth/session';
import { HouseholdProvider, useHousehold } from '@/lib/data/HouseholdProvider';
import { useToday } from '@/lib/data/useToday';
import { Frame } from '@/ui/Frame';
import { Messages } from '@/ui/Messages';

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
  useToday();
  const due = useSelector(() => store.care().filter(isDue).length);
  return (
    <Frame due={due}>
      <Slot />
    </Frame>
  );
}

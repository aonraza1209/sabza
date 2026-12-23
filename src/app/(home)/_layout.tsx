import { Slot } from 'expo-router';
import { Only } from '@/lib/auth/Only';
import { useSession } from '@/lib/auth/session';
import { HouseholdProvider } from '@/lib/data/HouseholdProvider';
import { Frame } from '@/ui/Frame';
import { Messages } from '@/ui/Messages';

export default function HomeLayout() {
  const { session } = useSession();
  return (
    <Only when="ready">
      {session.status === 'ready' && (
        <Messages>
          <HouseholdProvider home={session.home}>
            <Frame>
              <Slot />
            </Frame>
          </HouseholdProvider>
        </Messages>
      )}
    </Only>
  );
}

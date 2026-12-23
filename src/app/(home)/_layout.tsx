import { Slot } from 'expo-router';
import { Only } from '@/lib/auth/Only';
import { useSession } from '@/lib/auth/session';
import { HouseholdProvider } from '@/lib/data/HouseholdProvider';

export default function HomeLayout() {
  const { session } = useSession();
  return (
    <Only when="ready">
      {session.status === 'ready' && (
        <HouseholdProvider home={session.home}>
          <Slot />
        </HouseholdProvider>
      )}
    </Only>
  );
}

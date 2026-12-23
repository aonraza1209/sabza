// Who is logged in, and the way out. Moves to Settings (BUILD.md 8).
import { useState } from 'react';
import { View } from 'react-native';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Heading, Text } from '@/ui/Text';
import { useSession } from './session';

export function LogOut() {
  const c = useTheme();
  const { session, signOut } = useSession();
  const store = useHousehold();
  const [unsent, setUnsent] = useState(0);
  if (session.status !== 'ready') return null;

  const leave = async () => {
    await store.clearDevice();
    await signOut();
  };
  const askToLeave = () => {
    const waiting = store.unsent();
    if (waiting) setUnsent(waiting);
    else void leave();
  };
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderColor: c.line,
        paddingTop: space.lg,
        marginTop: space.md,
        gap: space.sm,
        alignItems: 'flex-start',
      }}
    >
      <Heading level={2}>{session.home.name}</Heading>
      <Text style={{ color: c.muted }}>You’re logged in as {session.home.email}.</Text>
      {unsent > 0 ? (
        <>
          <Text role="alert">
            Some changes haven’t been sent yet. If you log out now, they’ll be lost.
          </Text>
          <Button label="Stay logged in" onPress={() => setUnsent(0)} />
          <Button kind="standard" label="Log out anyway" onPress={() => void leave()} />
        </>
      ) : (
        <Button kind="standard" label="Log out" onPress={askToLeave} />
      )}
    </View>
  );
}

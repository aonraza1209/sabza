// Placeholder until the Today screen (BUILD.md 7c). Shows that login and saved data work.
import { useSelector } from '@legendapp/state/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/lib/auth/session';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { brand, space } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Heading, Text } from '@/ui/Text';

export default function Home() {
  const { session, signOut } = useSession();
  const store = useHousehold();
  const insets = useSafeAreaInsets();
  const plants = useSelector(() => store.plants().filter((p) => !p.archived_at).length);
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
    <ScrollView
      role="main"
      style={{ flex: 1, backgroundColor: brand.deep }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }]}
    >
      <Heading style={{ color: brand.onDeep }}>{session.home.name}</Heading>
      <Text style={{ color: brand.onDeepMuted }}>
        You’re logged in as {session.home.email}.{' '}
        {plants === 0
          ? 'Add your plants to start.'
          : `You have ${plants} ${plants === 1 ? 'plant' : 'plants'}.`}
      </Text>
      <Button
        kind="lime"
        link
        label={plants ? 'See your plants' : 'Add your plants'}
        onPress={() => router.navigate('/plants')}
      />
      {unsent > 0 ? (
        <>
          <Text role="alert" style={{ color: brand.onDeep }}>
            Some changes haven’t been sent yet. If you log out now, they’ll be lost.
          </Text>
          <Button kind="lime" label="Stay logged in" onPress={() => setUnsent(0)} />
          <Button kind="onDeep" label="Log out anyway" onPress={() => void leave()} />
        </>
      ) : (
        <Button kind="onDeep" label="Log out" onPress={askToLeave} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, width: '100%', maxWidth: 520 },
});

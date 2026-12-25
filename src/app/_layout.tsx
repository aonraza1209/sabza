import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SessionProvider, useSession } from '@/lib/auth/session';
import { openWithoutConnection } from '@/lib/install/install';
import { fontFiles } from '@/theme/fonts';
import { brand } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AccountPage } from '@/ui/AccountPage';
import { Button } from '@/ui/Button';

export default function RootLayout() {
  const [loaded, failed] = useFonts(fontFiles);
  useEffect(openWithoutConnection, []);
  return (
    <SessionProvider>
      <StatusBar style="light" />
      {/* A font that won't load must not keep anyone out: the system font steps in. */}
      {loaded || failed ? <Screens /> : <Waiting />}
    </SessionProvider>
  );
}

function Waiting() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: brand.deep }}>
      <ActivityIndicator size="large" color={brand.lime} aria-label="Loading" />
    </View>
  );
}

function Screens() {
  const c = useTheme();
  const { session, reload } = useSession();
  const { status } = session;
  if (status === 'loading') return <Waiting />;
  if (status === 'failed')
    return (
      <AccountPage
        title="Can’t open Sabza"
        intro="We couldn’t reach your household. Check your connection and try again."
      >
        <Button label="Try again" onPress={() => void reload()} />
      </AccountPage>
    );
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        title: 'Sabza',
        contentStyle: { backgroundColor: c.bg },
      }}
    />
  );
}

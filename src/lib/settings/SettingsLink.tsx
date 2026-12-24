// The way to Settings, at the end of Today. On wide screens it is also in the top bar.
import { router } from 'expo-router';
import { View } from 'react-native';
import { useSession } from '@/lib/auth/session';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Heading } from '@/ui/Text';

export function SettingsLink() {
  const c = useTheme();
  const { session } = useSession();
  if (session.status !== 'ready') return null;
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderColor: c.line,
        paddingTop: space.lg,
        marginTop: space.md,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.md,
      }}
    >
      <Heading level={2} style={{ flexShrink: 1 }}>
        {session.home.name}
      </Heading>
      <Button
        kind="standard"
        link
        icon="settings"
        label="Settings"
        onPress={() => router.navigate('/settings')}
      />
    </View>
  );
}

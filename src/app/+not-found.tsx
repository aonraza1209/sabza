import { Link, Stack } from 'expo-router';
import { Text, View } from 'react-native';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function NotFound() {
  const c = useTheme();
  return (
    <View style={{ flex: 1, padding: space.lg, gap: space.md, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: 'Not found', headerShown: false }} />
      <Text role="heading" aria-level={1} style={{ color: c.text, fontSize: 22 }}>
        This page doesn’t exist.
      </Text>
      <Link href="/" style={{ color: c.primary, minHeight: 44 }}>
        Go to Home
      </Link>
    </View>
  );
}

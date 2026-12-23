import { Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { todayIn } from '@core';
import { env } from '@/lib/env';
import { brand, space, type } from '@/theme/tokens';

// Placeholder Home. The Today screen replaces it (BUILD.md step 7, design/tracker/index.html).
export default function Home() {
  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title: 'Sabza', headerShown: false }} />
      <Text role="heading" aria-level={1} style={styles.title}>
        Sabza
      </Text>
      <Text style={styles.body}>
        The app is running ({env.EXPO_PUBLIC_APP_ENV}). Today in Dubai is {todayIn('Asia/Dubai')}.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: space.lg, gap: space.sm, backgroundColor: brand.deep },
  title: { fontSize: type.title, fontWeight: '700', color: brand.onDeep },
  body: { fontSize: type.body, color: brand.onDeepMuted },
});

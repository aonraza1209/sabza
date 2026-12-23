// The frame of every account screen: green brand band, then one short form.
import type { PropsWithChildren } from 'react';
import { Image, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand, breakpoint, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Heading, Text } from './Text';

export function AccountPage({
  title,
  intro,
  children,
}: PropsWithChildren<{ title: string; intro?: string }>) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= breakpoint.rail;
  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: c.bg }}>
      <View style={[wide ? styles.side : styles.top, { paddingTop: insets.top + space.md }]}>
        <Image source={{ uri: '/sprout.svg' }} style={wide ? styles.bigMark : styles.mark} alt="" />
        <Text strong style={[styles.name, wide && styles.bigName]}>
          Sabza
        </Text>
      </View>
      <ScrollView
        role="main"
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.content,
          wide && { justifyContent: 'center' },
          { paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <View style={styles.form}>
          <Heading>{title}</Heading>
          {intro && <Text style={{ color: c.muted }}>{intro}</Text>}
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  top: {
    backgroundColor: brand.deep,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingBottom: space.md,
  },
  side: {
    backgroundColor: brand.deep,
    width: '40%',
    maxWidth: 520,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  mark: { width: 30, height: 30 },
  bigMark: { width: 132, height: 132 },
  name: { color: brand.onDeep, fontSize: 21 },
  bigName: { fontSize: 40, lineHeight: 48 },
  content: { flexGrow: 1, alignItems: 'center', padding: space.md, paddingTop: space.xl },
  form: { width: '100%', maxWidth: 420, gap: space.md, borderRadius: radius.md },
});

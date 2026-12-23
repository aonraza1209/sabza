// The frame of every account screen: green brand band, then one short form.
import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand, breakpoint, space, type } from '@/theme/tokens';
import { useMotion } from '@/theme/useMotion';
import { useTheme } from '@/theme/useTheme';
import { Footer } from './Footer';
import { Logo } from './Logo';
import { Heading, Text } from './Text';

export function AccountPage({
  title,
  intro,
  children,
}: PropsWithChildren<{ title: string; intro?: string }>) {
  const c = useTheme();
  const { enter } = useMotion();
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= breakpoint.wide;
  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: c.bg }}>
      <View style={[wide ? styles.side : styles.top, { paddingTop: insets.top + space.md }]}>
        <Logo onDeep size={wide ? 64 : 32} />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom }]}
      >
        <View role="main" style={[styles.form, wide && { justifyContent: 'center' }, enter]}>
          <Heading style={styles.title}>{title}</Heading>
          {intro && <Text style={{ color: c.muted }}>{intro}</Text>}
          {children}
        </View>
        <View style={styles.foot}>
          <Footer />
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
  content: { flexGrow: 1, alignItems: 'center', padding: space.md, paddingTop: space.xl },
  form: { flexGrow: 1, width: '100%', maxWidth: 420, gap: space.md, paddingBottom: space.xl },
  // The form is narrow, so its title stays the phone's size.
  title: { fontSize: type.title, lineHeight: 36, letterSpacing: -0.8 },
  foot: { width: '100%', maxWidth: 420 },
});

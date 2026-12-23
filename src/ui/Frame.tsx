// The signed-in frame: a side rail on wide screens, a bottom bar on phones.
import { Link, usePathname, type Href } from 'expo-router';
import { useState, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand, breakpoint, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

// Today (7c), Schedule (7e) and Log (7d) join as they are built.
const PLACES: { href: Href; label: string; icon: IconName; here: (path: string) => boolean }[] = [
  { href: '/', label: 'Home', icon: 'home', here: (path) => path === '/' },
  { href: '/plants', label: 'Plants', icon: 'leaf', here: (path) => path.startsWith('/plants') },
];

export function Frame({ children }: PropsWithChildren) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const rail = useWindowDimensions().width >= breakpoint.rail;
  const [focused, setFocused] = useState('');
  const places = PLACES.map(({ href, label, icon, here }) => {
    const current = here(path);
    const ink = current ? brand.onLime : brand.onDeepMuted;
    return (
      <Link key={label} href={href} asChild>
        <Pressable
          {...(current ? { 'aria-current': 'page' } : {})}
          onFocus={() => setFocused(label)}
          onBlur={() => setFocused('')}
          style={StyleSheet.flatten([
            styles.place,
            rail ? styles.railPlace : styles.barPlace,
            current && { backgroundColor: brand.lime },
            focused === label && styles.focused,
          ])}
        >
          <Icon name={icon} color={ink} />
          <Text strong style={{ color: ink, ...(rail ? {} : { fontSize: 13, lineHeight: 16 }) }}>
            {label}
          </Text>
        </Pressable>
      </Link>
    );
  });
  return (
    <View
      style={{ flex: 1, flexDirection: rail ? 'row' : 'column-reverse', backgroundColor: c.bg }}
    >
      {rail ? (
        <View role="navigation" aria-label="Main" style={styles.rail}>
          <View style={styles.name}>
            <Icon name="leaf" color={brand.lime} size={26} />
            <Text strong style={{ color: brand.onDeep, fontSize: 23, lineHeight: 28 }}>
              Sabza
            </Text>
          </View>
          {places}
        </View>
      ) : (
        <View
          role="navigation"
          aria-label="Main"
          style={[styles.bar, { paddingBottom: insets.bottom + 6 }]}
        >
          {places}
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    width: 216,
    backgroundColor: brand.deep,
    paddingVertical: space.lg,
    paddingHorizontal: 14,
    gap: 6,
  },
  bar: {
    flexDirection: 'row',
    backgroundColor: brand.deep,
    paddingTop: 6,
    paddingHorizontal: space.sm,
    gap: space.xs,
  },
  name: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 12, paddingTop: 0 },
  place: { borderRadius: radius.md, alignItems: 'center' },
  railPlace: { flexDirection: 'row', gap: 12, minHeight: 46, paddingHorizontal: 12 },
  barPlace: { flex: 1, gap: 2, minHeight: 52, justifyContent: 'center' },
  focused: { outlineColor: brand.lime, outlineStyle: 'solid', outlineWidth: 3, outlineOffset: 2 },
});

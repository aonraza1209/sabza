// The signed-in frame: a glass top bar, and on phones a floating glass bar with the places.
import { Link, usePathname, type Href } from 'expo-router';
import {
  createContext,
  use,
  useEffect,
  useState,
  type PropsWithChildren,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sideOf } from '@/theme/layout';
import { bar, brand, breakpoint, minTapTarget, motion, radius, space, type } from '@/theme/tokens';
import { eased, useStill } from '@/theme/useMotion';
import { useTheme } from '@/theme/useTheme';
import { Button } from './Button';
import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';
import { Logo } from './Logo';
import { Text } from './Text';

const PLACES: { href: Href; label: string; icon: IconName; here: (path: string) => boolean }[] = [
  { href: '/', label: 'Today', icon: 'check', here: (path) => path === '/' },
  {
    href: '/schedule',
    label: 'Schedule',
    icon: 'calendar',
    here: (path) => path === '/schedule',
  },
  { href: '/plants', label: 'Plants', icon: 'leaf', here: (path) => path.startsWith('/plants') },
  { href: '/log', label: 'Log', icon: 'list', here: (path) => path === '/log' },
  {
    href: '/settings',
    label: 'Settings',
    icon: 'settings',
    here: (path) => path === '/settings',
  },
];

const ActionsContext = createContext<(actions: ReactNode) => void>(() => undefined);

/** While it is on screen, takes the place of the floating bar on phones. For acting on a selection. */
export function BarActions({ label, children }: PropsWithChildren<{ label: string }>) {
  const show = use(ActionsContext);
  useEffect(
    () =>
      show(
        <View role="group" aria-label={label} style={styles.actions}>
          {children}
        </View>,
      ),
    [show, label, children],
  );
  useEffect(() => () => show(null), [show]);
  return null;
}

/** `due` is the number of things to do today. Without `onLog` there is nothing to log care for. */
export function Frame({
  due,
  onLog,
  children,
}: PropsWithChildren<{ due: number; onLog?: (() => void) | undefined }>) {
  const c = useTheme();
  const still = useStill();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { width } = useWindowDimensions();
  const wide = width >= breakpoint.wide;
  const [focused, setFocused] = useState('');
  const [actions, setActions] = useState<ReactNode>(null);
  // Settings joins the bar only where there is room. It is also at the end of Today.
  const shown = PLACES.filter((p) => p.label !== 'Settings' || width >= breakpoint.twoColumn);
  const places = shown.map(({ href, label, icon, here }) => {
    const current = here(path);
    const count = href === '/' ? due : 0;
    const ink = current ? brand.onLime : c.text;
    return (
      <Link key={label} href={href} asChild>
        <Pressable
          {...(current ? { 'aria-current': 'page' } : {})}
          onFocus={() => setFocused(label)}
          onBlur={() => setFocused('')}
          style={StyleSheet.flatten([
            styles.place,
            !wide && styles.barPlace,
            !still && eased('background-color', motion.lift),
            current && { backgroundColor: brand.lime },
            focused === label && {
              outlineColor: c.primary,
              outlineStyle: 'solid' as const,
              outlineWidth: 3,
              outlineOffset: 2,
            },
          ])}
        >
          <Icon name={icon} color={ink} />
          <View style={{ flexDirection: 'row', gap: wide ? space.sm : space.xs }}>
            <Text strong={current} style={[{ color: ink }, !wide && styles.barWord]}>
              {label}
            </Text>
            {count > 0 && (
              <Text strong style={[{ color: ink }, !wide && styles.barWord]}>
                {count}
              </Text>
            )}
          </View>
        </Pressable>
      </Link>
    );
  });
  const top = {
    height: insets.top + bar.height,
    paddingTop: insets.top,
    paddingHorizontal: sideOf(width),
  };
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Glass role="banner" style={[styles.top, top]}>
        <Logo />
        {wide && (
          <View role="navigation" aria-label="Main" style={styles.places}>
            {places}
          </View>
        )}
        {onLog && (
          <View style={{ marginLeft: 'auto' }}>
            <Button icon="plus" label="Log care" onPress={onLog} />
          </View>
        )}
      </Glass>
      {!wide && (
        <View style={[styles.floating, { bottom: insets.bottom + bar.gap }]}>
          {actions ? (
            <Glass style={styles.bottom}>{actions}</Glass>
          ) : (
            <Glass role="navigation" aria-label="Main" style={styles.bottom}>
              {places}
            </Glass>
          )}
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <ActionsContext value={setActions}>{children}</ActionsContext>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: {
    position: 'absolute',
    zIndex: 1,
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    borderTopWidth: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
  },
  places: { flexDirection: 'row', gap: space.xs },
  floating: {
    position: 'absolute',
    zIndex: 1,
    left: bar.gap,
    right: bar.gap,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  bottom: {
    width: '100%',
    maxWidth: 480,
    height: bar.height,
    flexDirection: 'row',
    gap: space.xs,
    padding: 7,
    borderRadius: radius.full,
  },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    minHeight: minTapTarget,
    paddingHorizontal: space.md,
    borderRadius: radius.full,
  },
  // Four places fit only with the icon above the word.
  barPlace: {
    flexGrow: 1,
    flexDirection: 'column',
    minHeight: 48,
    gap: 2,
    paddingHorizontal: space.xs,
  },
  barWord: { fontSize: type.small, lineHeight: 18 },
  actions: { flex: 1, flexDirection: 'row', gap: space.xs },
});

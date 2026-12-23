import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { brand, radius, space } from '@/theme/tokens';
import { eased, useStill } from '@/theme/useMotion';
import { useTheme } from '@/theme/useTheme';
import { Drop } from './Drop';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type Kind = 'primary' | 'standard' | 'text' | 'lime';

interface Props {
  label: string;
  onPress: () => void;
  kind?: Kind;
  busy?: boolean;
  /** Set when pressing it opens another screen, so it is announced as a link. */
  link?: boolean;
  icon?: IconName;
  /** What it acts on, read out after the label. For buttons repeated down a list. */
  about?: string;
  /** Just pressed and done: the drop fills, and it can't be pressed again. */
  done?: boolean;
  /** Set inside the floating bar, to follow its shape. */
  round?: boolean;
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  busy = false,
  link = false,
  icon,
  about,
  done = false,
  round = false,
}: Props) {
  const c = useTheme();
  const still = useStill();
  const [focused, setFocused] = useState(false);
  const look = {
    primary: { back: c.primary, edge: c.primary, ink: c.onPrimary },
    standard: { back: 'transparent', edge: c.field, ink: c.text },
    text: { back: 'transparent', edge: 'transparent', ink: c.primary },
    lime: { back: brand.lime, edge: brand.lime, ink: brand.onLime },
  }[kind];
  const ring = kind === 'lime' ? brand.onDeep : c.text;
  return (
    <Pressable
      role={link ? 'link' : 'button'}
      {...(about ? { 'aria-label': `${label}, ${about}` } : {})}
      aria-busy={busy}
      disabled={busy || done}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.button,
        round && { borderRadius: radius.full },
        { backgroundColor: look.back, borderColor: look.edge, opacity: pressed ? 0.85 : 1 },
        !still && eased('transform', 200),
        pressed && !still && { transform: [{ scale: 0.97 }] },
        focused && { outlineColor: ring, outlineStyle: 'solid', outlineWidth: 3, outlineOffset: 2 },
      ]}
    >
      {busy && <ActivityIndicator size="small" color={look.ink} aria-hidden />}
      {icon &&
        !busy &&
        (icon === 'drop' ? (
          <Drop color={look.ink} full={done} />
        ) : (
          <Icon name={icon} color={look.ink} />
        ))}
      <Text strong style={{ color: look.ink, textAlign: 'center', flexShrink: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

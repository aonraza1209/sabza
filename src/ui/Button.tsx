import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { brand, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type Kind = 'primary' | 'standard' | 'text' | 'lime' | 'onDeep';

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
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  busy = false,
  link = false,
  icon,
  about,
}: Props) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  const look = {
    primary: { back: c.primary, edge: c.primary, ink: c.onPrimary },
    standard: { back: c.bg, edge: c.field, ink: c.text },
    text: { back: 'transparent', edge: 'transparent', ink: c.primary },
    lime: { back: brand.lime, edge: brand.lime, ink: brand.onLime },
    onDeep: { back: 'transparent', edge: brand.onDeepMuted, ink: brand.onDeep },
  }[kind];
  const ring = kind === 'lime' || kind === 'onDeep' ? brand.onDeep : c.text;
  return (
    <Pressable
      role={link ? 'link' : 'button'}
      {...(about ? { 'aria-label': `${label}, ${about}` } : {})}
      aria-busy={busy}
      disabled={busy}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: look.back, borderColor: look.edge, opacity: pressed ? 0.75 : 1 },
        focused && { outlineColor: ring, outlineStyle: 'solid', outlineWidth: 3, outlineOffset: 2 },
      ]}
    >
      {busy && <ActivityIndicator size="small" color={look.ink} aria-hidden />}
      {icon && !busy && <Icon name={icon} color={look.ink} />}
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
    borderRadius: radius.md,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

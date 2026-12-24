import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { minTapTarget, motion, radius, space } from '@/theme/tokens';
import { eased, useStill } from '@/theme/useMotion';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

/** Switches between parts of a screen that would otherwise sit one under the other. */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [value: T, label: string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  const c = useTheme();
  const still = useStill();
  const [focused, setFocused] = useState<T | null>(null);
  return (
    <View role="group" aria-label={label} style={[styles.all, { backgroundColor: c.surface }]}>
      {options.map(([key, text]) => {
        const on = key === value;
        return (
          <Pressable
            key={key}
            role="button"
            {...{ 'aria-pressed': on }}
            onPress={() => onChange(key)}
            onFocus={() => setFocused(key)}
            onBlur={() => setFocused(null)}
            style={[
              styles.one,
              !still && eased('background-color', motion.lift),
              on && { backgroundColor: c.primary },
              focused === key && {
                outlineColor: c.text,
                outlineStyle: 'solid',
                outlineWidth: 3,
                outlineOffset: 2,
              },
            ]}
          >
            <Text strong={on} style={{ color: on ? c.onPrimary : c.text, textAlign: 'center' }}>
              {text}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flexDirection: 'row', gap: space.xs, padding: space.xs, borderRadius: radius.md },
  one: {
    // Room by the length of the word, so four fit a very small phone.
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
    minHeight: minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs,
    borderRadius: radius.sm,
  },
});

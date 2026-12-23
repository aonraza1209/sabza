import { useId, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { minTapTarget, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

interface Props<T extends string> {
  label: string;
  options: readonly (readonly [value: T, label: string])[];
  value: T;
  onChange: (value: T) => void;
}

/** Pick one of a few. All choices stay visible. */
export function Choice<T extends string>({ label, options, value, onChange }: Props<T>) {
  const c = useTheme();
  const id = useId();
  const [focused, setFocused] = useState<T | null>(null);
  return (
    <View role="group" aria-labelledby={id} style={{ gap: space.xs }}>
      <Text strong nativeID={id}>
        {label}
      </Text>
      <View style={styles.options}>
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
                styles.option,
                {
                  borderColor: on ? c.primary : c.field,
                  backgroundColor: on ? c.primary : 'transparent',
                },
                focused === key && {
                  outlineColor: c.text,
                  outlineStyle: 'solid',
                  outlineWidth: 3,
                  outlineOffset: 2,
                },
              ]}
            >
              <Text strong={on} style={{ color: on ? c.onPrimary : c.text }}>
                {text}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  option: {
    minHeight: minTapTarget,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
});

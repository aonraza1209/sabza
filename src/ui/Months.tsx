import { useId, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { minTapTarget, radius, space, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

const name = (month: number) =>
  new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2026, month - 1, 1)))
    .slice(0, 3); // 'Sep', not 'Sept'
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

/** Turn months on and off. */
export function Months({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: readonly number[];
  onChange: (months: number[]) => void;
  error?: string | undefined;
}) {
  const c = useTheme();
  const id = useId();
  const [focused, setFocused] = useState(0);
  return (
    <View role="group" aria-labelledby={id} style={{ gap: space.xs }}>
      <Text strong nativeID={id}>
        {label}
      </Text>
      <View style={styles.grid}>
        {MONTHS.map((month) => {
          const on = value.includes(month);
          return (
            <View key={month} style={styles.cell}>
              <Pressable
                role="button"
                {...{ 'aria-pressed': on }}
                onPress={() => onChange(on ? value.filter((m) => m !== month) : [...value, month])}
                onFocus={() => setFocused(month)}
                onBlur={() => setFocused(0)}
                style={[
                  styles.month,
                  {
                    borderColor: on ? c.primary : c.field,
                    backgroundColor: on ? c.primary : 'transparent',
                  },
                  focused === month && {
                    outlineColor: c.text,
                    outlineStyle: 'solid',
                    outlineWidth: 3,
                    outlineOffset: 2,
                  },
                ]}
              >
                <Text strong={on} style={{ color: on ? c.onPrimary : c.text }}>
                  {name(month)}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      {error && (
        <Text role="alert" style={{ color: c.danger, fontSize: type.small, lineHeight: 20 }}>
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -space.xs },
  cell: { width: `${100 / 6}%`, padding: space.xs },
  month: {
    minHeight: minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
  },
});

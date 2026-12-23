import { createElement, useId } from 'react';
import { Platform, View } from 'react-native';
import { font } from '@/theme/fonts';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Choice } from './Choice';
import { Text } from './Text';

interface Props<T extends string> {
  label: string;
  options: readonly (readonly [value: T, label: string])[];
  value: T;
  onChange: (value: T) => void;
}

/** Pick one of many, with the device's own list. For four or fewer, use Choice. */
export function Select<T extends string>(props: Props<T>) {
  const { label, options, value, onChange } = props;
  const c = useTheme();
  const id = useId();
  if (Platform.OS !== 'web') return <Choice {...props} />;
  return (
    <View style={{ gap: space.xs }}>
      <Text strong nativeID={id}>
        {label}
      </Text>
      {createElement(
        'select',
        {
          value,
          'aria-labelledby': id,
          onChange: (e: { target: { value: string } }) => onChange(e.target.value as T),
          style: {
            boxSizing: 'border-box',
            width: '100%',
            minWidth: 0,
            height: 48,
            padding: `0 ${space.md - space.xs}px`,
            border: `1.5px solid ${c.field}`,
            borderRadius: radius.md,
            background: c.bg,
            color: c.text,
            fontFamily: font.body,
            fontSize: 16,
            colorScheme: 'light dark',
          },
        },
        options.map(([key, text]) => createElement('option', { key, value: key }, text)),
      )}
    </View>
  );
}

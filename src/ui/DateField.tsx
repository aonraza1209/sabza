import { createElement, useId } from 'react';
import { Platform, View } from 'react-native';
import { font } from '@/theme/fonts';
import { radius, space, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Field } from './Field';
import { Text } from './Text';

interface Props {
  label: string;
  /** 'YYYY-MM-DD', or empty. */
  value: string;
  max?: string;
  onChangeText: (value: string) => void;
  error?: string | undefined;
}

/** The browser's own date picker. */
export function DateField({ label, value, max, onChangeText, error }: Props) {
  const c = useTheme();
  const id = useId();
  if (Platform.OS !== 'web')
    return <Field label={label} value={value} onChangeText={onChangeText} error={error} />;
  return (
    <View style={{ gap: space.xs }}>
      <Text strong nativeID={`${id}-label`}>
        {label}
      </Text>
      {createElement('input', {
        type: 'date',
        value,
        max,
        'aria-labelledby': `${id}-label`,
        'aria-describedby': error ? `${id}-note` : undefined,
        'aria-invalid': !!error,
        onChange: (e: { target: { value: string } }) => onChangeText(e.target.value),
        style: {
          boxSizing: 'border-box',
          width: '100%',
          minWidth: 0,
          height: 48,
          padding: `0 ${space.md}px`,
          border: `1.5px solid ${error ? c.danger : c.field}`,
          borderRadius: radius.md,
          background: c.bg,
          color: c.text,
          fontFamily: font.body,
          fontSize: 16,
          colorScheme: 'light dark',
        },
      })}
      {error && (
        <Text
          nativeID={`${id}-note`}
          role="alert"
          style={{ color: c.danger, fontSize: type.small, lineHeight: 20 }}
        >
          {error}
        </Text>
      )}
    </View>
  );
}

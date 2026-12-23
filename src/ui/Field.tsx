import { useId, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { font } from '@/theme/fonts';
import { brand, minTapTarget, radius, space, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface Props extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | undefined;
  hint?: string;
  /** Hides what is typed, with a Show button. */
  secret?: boolean;
  icon?: IconName;
  /** Shows the label only to screen readers. Give it a placeholder. */
  hideLabel?: boolean;
  /** Set when it sits on the green band. */
  onDeep?: boolean;
}

export function Field({
  label,
  error,
  hint,
  secret = false,
  icon,
  onDeep = false,
  hideLabel = false,
  ...input
}: Props) {
  const c = useTheme();
  const id = useId();
  const [shown, setShown] = useState(false);
  const [focused, setFocused] = useState(false);
  const note = error ?? hint;
  return (
    <View style={{ gap: space.xs }}>
      {!hideLabel && (
        <Text strong nativeID={`${id}-label`} style={onDeep && { color: brand.onDeep }}>
          {label}
        </Text>
      )}
      <View
        style={[
          styles.box,
          { borderColor: error ? c.danger : focused ? c.primary : c.field, backgroundColor: c.bg },
          focused && {
            outlineColor: onDeep ? brand.lime : c.primary,
            outlineStyle: 'solid',
            outlineWidth: 2,
          },
        ]}
      >
        {icon && (
          <View style={{ paddingLeft: 12, marginRight: -space.xs }}>
            <Icon name={icon} color={c.muted} />
          </View>
        )}
        <TextInput
          {...input}
          aria-label={label}
          {...(hideLabel ? {} : { 'aria-labelledby': `${id}-label` })}
          {...(note ? { 'aria-describedby': `${id}-note` } : {})}
          {...{ 'aria-invalid': !!error }}
          secureTextEntry={secret && !shown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholderTextColor={c.muted}
          style={[
            styles.input,
            input.multiline && styles.lines,
            { color: c.text, outlineStyle: 'none' } as object,
          ]}
        />
        {secret && (
          <Pressable
            role="button"
            aria-label={`${shown ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
            onPress={() => setShown(!shown)}
            style={styles.show}
          >
            <Text strong style={{ color: c.primary }}>
              {shown ? 'Hide' : 'Show'}
            </Text>
          </Pressable>
        )}
      </View>
      {note && (
        <Text
          nativeID={`${id}-note`}
          role={error ? 'alert' : undefined}
          style={{ color: error ? c.danger : c.muted, fontSize: type.small, lineHeight: 20 }}
        >
          {note}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  // 16 px or more, or iPhones zoom in on focus.
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 45,
    paddingHorizontal: space.md,
    fontFamily: font.body,
    fontSize: 16,
  },
  lines: { paddingVertical: space.sm + space.xs, minHeight: 90 },
  show: { minHeight: minTapTarget, paddingHorizontal: space.md, justifyContent: 'center' },
});

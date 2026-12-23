import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, type TextStyle } from 'react-native';
import { useTheme } from '@/theme/useTheme';
import { Text } from '@/ui/Text';

/** A plant's name that opens its page. */
export function PlantLink({ id, name, style }: { id: string; name: string; style?: TextStyle }) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Link href={`/plants/${id}`} asChild>
      <Text
        strong
        {...{ onFocus: () => setFocused(true), onBlur: () => setFocused(false) }}
        style={StyleSheet.flatten([
          { alignSelf: 'flex-start' },
          style,
          focused && ({ outline: `3px solid ${c.primary}`, outlineOffset: 2 } as object),
        ])}
      >
        {name}
      </Text>
    </Link>
  );
}

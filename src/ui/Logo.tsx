// Placeholder until Aon supplies the real logo: replace it here and every screen follows.
import { StyleSheet, useColorScheme, View } from 'react-native';
import { font } from '@/theme/fonts';
import { brand, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

/** `onDeep` when it sits on the green band. */
export function Logo({ size = 32, onDeep = false }: { size?: number; onDeep?: boolean }) {
  const c = useTheme();
  const dark = useColorScheme() === 'dark' || onDeep;
  return (
    <View style={styles.logo}>
      <View
        aria-hidden
        style={[
          styles.tile,
          { width: size, height: size, borderRadius: size / 4 },
          { backgroundColor: dark ? brand.lime : brand.deep },
        ]}
      >
        <Text
          style={{
            fontFamily: font.heading,
            fontSize: size * 0.6,
            lineHeight: size,
            color: dark ? brand.deep : brand.lime,
          }}
        >
          S
        </Text>
      </View>
      <Text
        style={{
          fontFamily: font.heading,
          fontSize: size * 0.7,
          lineHeight: size,
          letterSpacing: size * -0.014,
          color: onDeep ? brand.onDeep : c.text,
        }}
      >
        Sabza
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  tile: { alignItems: 'center', justifyContent: 'center' },
});

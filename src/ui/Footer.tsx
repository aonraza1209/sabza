import { Image, StyleSheet, useColorScheme, View } from 'react-native';
import { space, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

// The brand's own files. Never retype or recolour them.
const WORDMARK = { light: '/aonbuilds-wordmark.svg', dark: '/aonbuilds-wordmark-reversed.svg' };

/** The end of every page. */
export function Footer() {
  const c = useTheme();
  const dark = useColorScheme() === 'dark';
  const words = [styles.words, { color: c.muted }];
  return (
    <View role="contentinfo" style={[styles.footer, { borderColor: c.line }]}>
      <Text style={words}>© {new Date().getFullYear()} aonbuilds</Text>
      <View style={styles.by}>
        <Text style={words}>Powered by</Text>
        <Image
          source={{ uri: dark ? WORDMARK.dark : WORDMARK.light }}
          aria-label="aonbuilds"
          resizeMode="contain"
          style={styles.wordmark}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.lg,
    rowGap: space.sm,
    borderTopWidth: 1,
    paddingVertical: space.lg,
  },
  by: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  words: { fontSize: type.small, lineHeight: 20 },
  wordmark: { width: 103, height: 15 },
});

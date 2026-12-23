import type { PropsWithChildren } from 'react';
import { Modal, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { breakpoint, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Heading } from './Text';

/** A dialog: centred on desktop, up from the bottom on phones. Escape closes it. */
export function Sheet({
  title,
  onClose,
  children,
}: PropsWithChildren<{ title: string; onClose: () => void }>) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const phone = useWindowDimensions().width <= breakpoint.phone;
  return (
    <Modal visible transparent onRequestClose={onClose} {...{ 'aria-label': title }}>
      <View style={[styles.behind, phone ? styles.bottom : styles.middle]}>
        <View
          style={[styles.sheet, { backgroundColor: c.bg }, phone ? styles.phone : styles.desktop]}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.lg }]}
          >
            <Heading level={2}>{title}</Heading>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  behind: { flex: 1, backgroundColor: '#07150ECC' },
  bottom: { justifyContent: 'flex-end' },
  middle: { justifyContent: 'center', alignItems: 'center' },
  sheet: { width: '100%', overflow: 'hidden' },
  phone: {
    maxHeight: '94%',
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  desktop: { maxWidth: 540, maxHeight: '92%', borderRadius: radius.sheet },
  content: { padding: space.lg, gap: space.md },
});

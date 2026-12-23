import { useState, type PropsWithChildren } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand, breakpoint, minTapTarget, radius, space } from '@/theme/tokens';
import { useMotion } from '@/theme/useMotion';
import { useTheme } from '@/theme/useTheme';
import { Glass } from './Glass';
import { Icon } from './Icon';
import { Heading } from './Text';

/** A dialog: centred on desktop, up from the bottom on phones. Escape closes it. */
export function Sheet({
  title,
  onClose,
  children,
}: PropsWithChildren<{ title: string; onClose: () => void }>) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { rise } = useMotion();
  const [focused, setFocused] = useState(false);
  const phone = useWindowDimensions().width <= breakpoint.phone;
  return (
    <Modal visible transparent onRequestClose={onClose} {...{ 'aria-label': title }}>
      <View style={[styles.behind, phone ? styles.bottom : styles.middle]}>
        <Glass sheet style={[styles.sheet, phone ? styles.phone : styles.desktop, rise]}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.lg }]}
          >
            <Heading level={2} style={styles.title}>
              {title}
            </Heading>
            {children}
          </ScrollView>
          {/* Last, so a form opens on its first field. */}
          <Pressable
            role="button"
            aria-label="Close this window"
            onPress={onClose}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={[
              styles.close,
              focused && { outlineColor: c.primary, outlineStyle: 'solid', outlineWidth: 3 },
            ]}
          >
            <Icon name="close" color={c.text} />
          </Pressable>
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  behind: { flex: 1, backgroundColor: brand.scrim },
  bottom: { justifyContent: 'flex-end' },
  middle: { justifyContent: 'center', alignItems: 'center' },
  sheet: { width: '100%', overflow: 'hidden' },
  phone: {
    maxHeight: '94%',
    borderBottomWidth: 0,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  desktop: { maxWidth: 540, maxHeight: '92%', borderRadius: radius.lg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md },
  title: { marginRight: minTapTarget, minHeight: minTapTarget, paddingTop: 9 },
  close: {
    width: minTapTarget,
    height: minTapTarget,
    position: 'absolute',
    top: space.md,
    right: space.md,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

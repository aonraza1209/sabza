import type { PropsWithChildren, ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clearOfBar, sideOf } from '@/theme/layout';
import { bar, breakpoint, space } from '@/theme/tokens';
import { css, useMotion } from '@/theme/useMotion';
import { useTheme } from '@/theme/useTheme';
import { Footer } from './Footer';

/** The scrolling part of a signed-in screen, under the glass bars. `header` spans the full width. */
export function Page({ header, children }: PropsWithChildren<{ header?: ReactNode }>) {
  const c = useTheme();
  const { enter } = useMotion();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= breakpoint.wide;
  const side = sideOf(width);
  const top = insets.top + bar.height;
  const bottom = clearOfBar(width, insets.bottom);
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={[
        { flex: 1, backgroundColor: c.bg },
        // Keeps whatever the keyboard moves to out from behind the bars.
        css({ scrollPaddingTop: top + space.md, scrollPaddingBottom: bottom + space.md }),
      ]}
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <View style={[{ flexGrow: 1 }, enter]}>
        <View role="main" style={{ flexGrow: 1 }}>
          {header}
          <View
            style={{
              gap: space.md,
              paddingHorizontal: side,
              paddingTop: (header ? 0 : top) + (wide ? space.xl : header ? space.lg : space.md),
              paddingBottom: space.xl,
            }}
          >
            {children}
          </View>
        </View>
        <View style={{ paddingHorizontal: side, paddingBottom: bottom }}>
          <Footer />
        </View>
      </View>
    </ScrollView>
  );
}

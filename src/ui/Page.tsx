import type { PropsWithChildren, ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { breakpoint, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** The scrolling white area of a signed-in screen. `header` spans the full width above it. */
export function Page({ header, children }: PropsWithChildren<{ header?: ReactNode }>) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= breakpoint.rail;
  const side = wide ? 40 : space.md;
  return (
    <ScrollView
      role="main"
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: c.bg }}
    >
      {header}
      <View
        style={{
          width: '100%',
          maxWidth: 1360,
          gap: space.md,
          paddingHorizontal: side,
          paddingTop: (header ? 0 : insets.top) + (wide ? space.xl : space.md),
          paddingBottom: 96, // clear of the message bar
        }}
      >
        {children}
      </View>
    </ScrollView>
  );
}

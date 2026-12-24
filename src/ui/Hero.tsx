import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sideOf } from '@/theme/layout';
import { bar, brand, breakpoint, space } from '@/theme/tokens';
import { Heading, Text } from './Text';

/** The green band at the top of a main screen. It starts behind the glass top bar. */
export function Hero({
  title,
  intro,
  action,
  children,
}: {
  title: string;
  intro?: string;
  action?: ReactNode;
  /** Gets the space at the sides, for things that scroll out to the edge of the screen. */
  children?: (side: number) => ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= breakpoint.wide;
  const side = sideOf(width);
  return (
    <View
      style={{
        backgroundColor: brand.deep,
        paddingTop: insets.top + bar.height + (wide ? 44 : space.md),
        paddingBottom: wide ? space.xl : space.md,
      }}
    >
      <View style={[styles.head, { paddingHorizontal: side }]}>
        <View style={{ flex: 1, minWidth: 0, gap: wide ? space.sm : space.xs }}>
          <Heading style={{ color: brand.onDeep }}>{title}</Heading>
          {intro && <Text style={{ color: brand.onDeepMuted }}>{intro}</Text>}
        </View>
        {action}
      </View>
      {children?.(side)}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});

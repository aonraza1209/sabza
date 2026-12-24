// A photo with the plant's name under it: the building block of the phone screens.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';
import type { PlantRow } from '@/lib/data/rows';
import { brand, radius, space, type } from '@/theme/tokens';
import { css } from '@/theme/useMotion';
import { useTheme } from '@/theme/useTheme';
import { Icon, type IconName } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { PlantPhoto } from './PlantPhoto';

interface Props extends Omit<PressableProps, 'style' | 'children'> {
  plant: PlantRow;
  /** Width of the photo for each unit of height. */
  ratio: number;
  /** A word on the photo, with its icon. */
  mark?: { icon: IconName; word: string; filled?: boolean } | null;
  selected?: boolean;
  /** Already dealt with: the photo fades back. */
  faded?: boolean;
  /** The lines under the name. */
  children?: ReactNode;
}

export function PhotoTile({
  plant,
  ratio,
  mark,
  selected = false,
  faded = false,
  children,
  ...press
}: Props) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      {...press}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={StyleSheet.flatten([
        styles.tile,
        focused && {
          outlineColor: c.text,
          outlineStyle: 'solid' as const,
          outlineWidth: 3,
          outlineOffset: 2,
        },
      ])}
    >
      <View
        style={[
          styles.photo,
          selected && { outlineColor: c.primary, outlineStyle: 'solid', outlineWidth: 3 },
        ]}
      >
        <View style={faded && { opacity: 0.45 }}>
          <PlantPhoto plant={plant} alt="" ratio={ratio} corners={radius.md} leaf={40} />
        </View>
        {mark && (
          <View style={styles.mark}>
            <Icon name={mark.icon} color={brand.onLime} size={16} filled={!!mark.filled} />
            <Text strong style={styles.word}>
              {mark.word}
            </Text>
          </View>
        )}
      </View>
      <Text strong style={styles.line}>
        {plant.name}
      </Text>
      {children}
    </Pressable>
  );
}

/** Photos side by side. `after` follows the last one without being part of the list. */
export function PhotoGrid({
  plants,
  across,
  tile,
  after,
}: {
  plants: readonly PlantRow[];
  across: number;
  tile: (plant: PlantRow) => ReactNode;
  after?: ReactNode;
}) {
  const cell = [styles.cell, { width: `${100 / across}%` as const }];
  return (
    <View style={styles.grid}>
      <View role="list" style={css({ display: 'contents' })}>
        {plants.map((plant) => (
          <View key={plant.id} role="listitem" style={cell}>
            {tile(plant)}
          </View>
        ))}
      </View>
      {after && <View style={cell}>{after}</View>}
    </View>
  );
}

const GAP = 12;
export const tileLine = { fontSize: type.small, lineHeight: 18 } as const;
const styles = StyleSheet.create({
  tile: { borderRadius: radius.md },
  photo: { borderRadius: radius.md, outlineOffset: 3, marginBottom: 6 },
  mark: {
    position: 'absolute',
    top: space.sm,
    left: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
    backgroundColor: brand.lime,
  },
  word: { ...tileLine, color: brand.onLime },
  line: tileLine,
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -GAP / 2, rowGap: GAP },
  cell: { paddingHorizontal: GAP / 2 },
});

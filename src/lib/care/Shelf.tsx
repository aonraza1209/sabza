// The photo shelf: every plant, driest first.
import type { PlanItem } from '@core';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { PlantRow } from '@/lib/data/rows';
import { PlantPhoto } from '@/lib/plants/PlantPhoto';
import { brand, breakpoint, palette, radius, type } from '@/theme/tokens';
import { useMotion } from '@/theme/useMotion';
import { Text } from '@/ui/Text';
import { dueWords } from './words';

export function Shelf({
  checks,
  plants,
  today,
  side,
}: {
  checks: readonly PlanItem[];
  plants: ReadonlyMap<string, PlantRow>;
  today: string;
  /** Space at the edges, so cards scroll out to the side of the screen. */
  side: number;
}) {
  const phone = useWindowDimensions().width < breakpoint.wide;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginBottom: -4 }}
      contentContainerStyle={{ gap: 12, paddingHorizontal: side, paddingTop: 20, paddingBottom: 4 }}
    >
      {checks.map((item) => {
        const plant = plants.get(item.plantId);
        if (!plant) return null;
        return <Card key={item.planId} item={item} plant={plant} today={today} phone={phone} />;
      })}
    </ScrollView>
  );
}

function Card({
  item,
  plant,
  today,
  phone,
}: {
  item: PlanItem;
  plant: PlantRow;
  today: string;
  phone: boolean;
}) {
  const { lift } = useMotion();
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const late = item.status === 'overdue';
  const when = dueWords(item, today);
  const now = when === 'Today';
  const color = late ? palette.dark.danger : now ? brand.lime : brand.onDeepMuted;
  return (
    <Link href={`/plants/${plant.id}`} asChild>
      <Pressable
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={StyleSheet.flatten([
          styles.card,
          { width: phone ? 148 : 172 },
          lift(hovered),
          focused && styles.focused,
        ])}
      >
        <PlantPhoto plant={plant} alt="" ratio={phone ? 148 / 164 : 172 / 184} corners={0} />
        <View style={styles.words}>
          <Text strong style={styles.name}>
            {plant.name}
          </Text>
          <Text strong={late || now} style={[styles.when, { color }]}>
            {now ? 'Check today' : when}
          </Text>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: brand.deepRaised },
  words: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 4,
    minHeight: 84,
    padding: 12,
    paddingTop: 10,
  },
  name: { color: brand.onDeep, fontSize: type.small, lineHeight: 19 },
  when: { fontSize: type.small, lineHeight: 19 },
  focused: { outlineColor: brand.lime, outlineStyle: 'solid', outlineWidth: 3, outlineOffset: 2 },
});

// The photo shelf: every plant, driest first.
import type { PlanItem } from '@core';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { PlantRow } from '@/lib/data/rows';
import { PlantPhoto } from '@/lib/plants/PlantPhoto';
import { brand, breakpoint, palette } from '@/theme/tokens';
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
  const phone = useWindowDimensions().width <= breakpoint.phone;
  const [focused, setFocused] = useState('');
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={!phone}
      contentContainerStyle={{ gap: phone ? 10 : 12, paddingHorizontal: side, paddingVertical: 20 }}
    >
      {checks.map((item) => {
        const plant = plants.get(item.plantId);
        if (!plant) return null;
        const late = item.status === 'overdue';
        const when = dueWords(item, today);
        return (
          <Link key={item.planId} href={`/plants/${plant.id}`} asChild>
            <Pressable
              onFocus={() => setFocused(item.planId)}
              onBlur={() => setFocused('')}
              style={StyleSheet.flatten([
                styles.card,
                { width: phone ? 112 : 148 },
                focused === item.planId && styles.focused,
              ])}
            >
              <PlantPhoto
                plant={plant}
                alt=""
                ratio={phone ? 112 / 104 : 148 / 178}
                corners={0}
                leaf={phone ? 44 : 62}
              />
              <View style={styles.words}>
                <Text strong style={styles.name}>
                  {plant.name}
                </Text>
                <Text style={[styles.when, { color: late ? palette.dark.danger : brand.lime }]}>
                  {when === 'Today' ? 'Check today' : when}
                </Text>
              </View>
            </Pressable>
          </Link>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, overflow: 'hidden', backgroundColor: brand.deepRaised },
  words: { flex: 1, justifyContent: 'space-between', gap: 4, padding: 10 },
  name: { color: brand.onDeep, fontSize: 14, lineHeight: 18 },
  when: { fontSize: 14, lineHeight: 18 },
  focused: { outlineColor: brand.lime, outlineStyle: 'solid', outlineWidth: 3, outlineOffset: 2 },
});

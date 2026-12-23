// The days ahead: one row per plant, one column per day.
import { addDays, comingCare, type PlanItem } from '@core';
import { useSelector } from '@legendapp/state/react';
import { StyleSheet, View } from 'react-native';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { toPlan } from '@/lib/data/household';
import type { PlantRow } from '@/lib/data/rows';
import { formatDay } from '@/lib/plants/words';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { PlantLink } from './PlantLink';
import { TASK_NAMES } from './words';

interface Day {
  water?: { estimate: boolean };
  other: string[];
}

export function Timeline({
  plants,
  items,
  today,
  days,
}: {
  plants: readonly PlantRow[];
  items: readonly PlanItem[];
  today: string;
  days: number;
}) {
  const c = useTheme();
  const store = useHousehold();
  const dates = Array.from({ length: days }, (_, i) => addDays(today, i));
  const rows = useSelector(() =>
    plants.map((plant) => {
      const byDay = new Map<string, Day>(dates.map((d) => [d, { other: [] }]));
      for (const plan of store.plansOf(plant.id)) {
        const item = items.find((i) => i.planId === plan.id);
        if (!item) continue;
        for (const { on, estimate } of comingCare(toPlan(plan), item.next, today, days)) {
          const day = byDay.get(on)!;
          if (plan.task_type === 'water') day.water = { estimate };
          else day.other.push(plan.custom_label ?? TASK_NAMES[plan.task_type]);
        }
      }
      return { plant, days: [...byDay] };
    }),
  );
  const weekday = (d: string) =>
    new Intl.DateTimeFormat('en-GB', { weekday: 'narrow', timeZone: 'UTC' }).format(
      new Date(`${d}T00:00:00Z`),
    );

  return (
    <View>
      <View style={styles.row} aria-hidden>
        <View style={styles.name} />
        {dates.map((d, i) => (
          <Text
            key={d}
            strong={i === 0}
            style={[styles.date, { color: i === 0 ? c.text : c.muted }]}
          >
            {weekday(d)}
            {'\n'}
            {Number(d.slice(8))}
          </Text>
        ))}
      </View>
      {rows.map(({ plant, days: cells }) => (
        <View key={plant.id} style={[styles.row, styles.line, { borderColor: c.line }]}>
          <View style={styles.name}>
            <PlantLink id={plant.id} name={plant.name} style={styles.link} />
          </View>
          {cells.map(([date, { water, other }], i) => {
            const words = [...(water ? ['Check soil'] : []), ...other].join(', ');
            return (
              <View
                key={date}
                {...(words
                  ? { role: 'img', 'aria-label': `${formatDay(date, today)}: ${words}` }
                  : {})}
                style={[styles.cell, i === 0 && { backgroundColor: c.surface }]}
              >
                {water && <Icon name="drop" color={c.water} size={17} filled={!water.estimate} />}
                {other.length > 0 && (
                  <View style={[styles.square, { backgroundColor: c.primary }]} />
                )}
              </View>
            );
          })}
        </View>
      ))}
      <View style={styles.key}>
        <View style={styles.meaning}>
          <Icon name="drop" color={c.water} size={16} filled />
          <Text style={[styles.small, { color: c.muted }]}>Soil check, from your log</Text>
        </View>
        <View style={styles.meaning}>
          <Icon name="drop" color={c.water} size={16} />
          <Text style={[styles.small, { color: c.muted }]}>Soil check, estimate</Text>
        </View>
        <View style={styles.meaning}>
          <View style={[styles.square, { backgroundColor: c.primary }]} />
          <Text style={[styles.small, { color: c.muted }]}>Other care</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', minHeight: 42 },
  line: { borderTopWidth: 1 },
  name: { width: 112, justifyContent: 'center', paddingRight: space.sm, paddingVertical: 4 },
  link: { fontSize: 14, lineHeight: 17 },
  date: { flex: 1, minWidth: 0, textAlign: 'center', fontSize: 14, lineHeight: 17 },
  cell: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 2 },
  square: { width: 8, height: 8, borderRadius: 2 },
  key: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4, marginTop: 12 },
  meaning: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  small: { fontSize: 14, lineHeight: 20 },
});

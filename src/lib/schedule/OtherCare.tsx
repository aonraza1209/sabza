// Every task except watering, at its next date. Plants that share one are on the same row.
import { otherCare, type CareItem } from '@core';
import { StyleSheet, View } from 'react-native';
import { dueWords, taskName } from '@/lib/care/words';
import type { PlantRow } from '@/lib/data/rows';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from '@/ui/Text';

export function OtherCare({
  plants,
  care,
  today,
}: {
  plants: readonly PlantRow[];
  care: readonly CareItem[];
  today: string;
}) {
  const c = useTheme();
  const names = new Map(plants.map((p) => [p.id, p.name]));
  const groups = otherCare(care, [...names.keys()]);
  if (!groups.length)
    return <Text>No other care is planned. You can add tasks on each plant’s page.</Text>;
  return (
    <View style={{ gap: space.sm }}>
      <Text style={{ color: c.muted }}>These dates move when you log care.</Text>
      <View role="list">
        {groups.map(({ item, plantIds }) => (
          <View key={item.planId} role="listitem" style={[styles.row, { borderColor: c.line }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text strong>{taskName(item)}</Text>
              <Text style={{ color: c.muted }}>
                {plants.length > 1 && plantIds.length === plants.length
                  ? 'All plants'
                  : plantIds.map((id) => names.get(id)).join(', ')}
              </Text>
            </View>
            <Text
              strong={item.status === 'overdue'}
              style={{ color: item.status === 'overdue' ? c.danger : c.text }}
            >
              {dueWords(item, today)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
});

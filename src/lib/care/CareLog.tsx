// Care that was logged, newest first and grouped by day. Each entry can be changed or deleted.
import { byDay } from '@core';
import { useSelector } from '@legendapp/state/react';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { CareEventRow } from '@/lib/data/rows';
import { space, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { LogCareForm } from './LogCareForm';
import { PlantLink } from './PlantLink';
import { dayWords, entryWords } from './words';

/** How many entries to show at first, and to add each time. */
const ON_PLANT = 8;
const ON_LOG = 30;

/** One plant's log, or everyone's with the plants' names. */
export function CareLog({ plantId, today }: { plantId?: string | undefined; today: string }) {
  const c = useTheme();
  const store = useHousehold();
  const page = plantId ? ON_PLANT : ON_LOG;
  const [shown, setShown] = useState(page);
  const [editing, setEditing] = useState<CareEventRow | null>(null);
  const names = useSelector(() => new Map(store.plants().map((p) => [p.id, p.name])));
  const log = useSelector(() => store.log(plantId)).filter((e) => names.has(e.plant_id));

  if (!log.length)
    return <Text style={{ color: c.muted }}>No care logged yet. What you log appears here.</Text>;
  return (
    <View style={{ gap: space.md }}>
      {byDay(log.slice(0, shown)).map(({ day, entries }) => (
        <View key={day} role="group" aria-label={dayWords(day, today)}>
          <Text strong style={{ color: c.muted, fontSize: type.small, paddingBottom: space.xs }}>
            {dayWords(day, today)}
          </Text>
          <View role="list">
            {entries.map((entry) => (
              <Entry
                key={entry.id}
                entry={entry}
                plantName={plantId ? undefined : names.get(entry.plant_id)}
                onEdit={() => setEditing(entry)}
              />
            ))}
          </View>
        </View>
      ))}
      {log.length > shown && (
        <View style={{ alignItems: 'flex-start' }}>
          <Button kind="standard" label="Show older" onPress={() => setShown(shown + page)} />
        </View>
      )}
      {editing && <LogCareForm entry={editing} onClose={() => setEditing(null)} />}
    </View>
  );
}

function Entry({
  entry,
  plantName,
  onEdit,
}: {
  entry: CareEventRow;
  plantName: string | undefined;
  onEdit: () => void;
}) {
  const c = useTheme();
  const store = useHousehold();
  const words = useSelector(() => entryWords(entry, store.ownName(entry)));
  const water = entry.task_type === 'water';
  const icon = entry.outcome === 'skipped' ? 'skip' : water ? 'drop' : 'check';
  const what = [words, entry.amount_ml ? `${entry.amount_ml} ml` : ''].filter(Boolean).join(', ');
  return (
    <View role="listitem" style={[styles.entry, { borderColor: c.line }]}>
      <Icon
        name={icon}
        color={water ? c.water : c.primary}
        filled={water && entry.outcome === 'done'}
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        {plantName && <PlantLink id={entry.plant_id} name={plantName} />}
        <Text strong={!plantName}>{what}</Text>
        {!!entry.notes && <Text style={{ color: c.muted }}>{entry.notes}</Text>}
      </View>
      <Button
        kind="text"
        label="Edit"
        about={[words, plantName, entry.done_on].filter(Boolean).join(', ')}
        onPress={onEdit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.xs,
    borderTopWidth: 1,
  },
});

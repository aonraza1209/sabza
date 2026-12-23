// One plant's jobs for today, on phones. Each can be undone here until the sheet closes.
import type { CareItem } from '@core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { LogCare } from '@/lib/data/household';
import type { PlantRow } from '@/lib/data/rows';
import { useFeed } from '@/lib/schedule/useFeed';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { keyOf } from './leaving';
import { useLogCare } from './useLogCare';
import { dueWords, guidance, taskName } from './words';

interface Done {
  word: string;
  undo: () => void;
}

export function JobsSheet({
  plant,
  items,
  today,
  onClose,
}: {
  plant: PlantRow;
  items: readonly CareItem[];
  today: string;
  onClose: () => void;
}) {
  const logCare = useLogCare();
  const [done, setDone] = useState<Readonly<Record<string, Done>>>({});
  const finish = (item: CareItem, word: string, care: LogCare) => {
    const undo = logCare(care);
    // The last one closes the sheet; the message under it still has Undo.
    if (items.every((i) => i === item || done[keyOf(i)])) return onClose();
    setDone({ ...done, [keyOf(item)]: { word, undo } });
  };
  const undo = (item: CareItem) => {
    const { [keyOf(item)]: gone, ...rest } = done;
    gone?.undo();
    setDone(rest);
  };
  return (
    <Sheet title={plant.name} onClose={onClose}>
      <View role="list">
        {items.map((item) => (
          <Job
            key={keyOf(item)}
            item={item}
            plant={plant}
            today={today}
            done={done[keyOf(item)]}
            onFinish={(word, care) => finish(item, word, care)}
            onUndo={() => undo(item)}
          />
        ))}
      </View>
    </Sheet>
  );
}

function Job({
  item,
  plant,
  today,
  done,
  onFinish,
  onUndo,
}: {
  item: CareItem;
  plant: PlantRow;
  today: string;
  done: Done | undefined;
  onFinish: (word: string, care: LogCare) => void;
  onUndo: () => void;
}) {
  const c = useTheme();
  const feed = useFeed(item, plant);
  const about = `${item.kind === 'job' ? item.label : taskName(item)}, ${plant.name}`;
  const care = item.kind === 'job' ? { plantId: plant.id, jobId: item.jobId } : { plantId: plant.id, planId: item.planId }; // prettier-ignore
  return (
    <View role="listitem" style={[styles.job, { borderColor: c.line }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={done && { color: c.muted }}>{guidance(item, plant, today, feed)}</Text>
        {done ? (
          <Text strong>{done.word}</Text>
        ) : (
          item.kind === 'plan' &&
          item.status === 'overdue' && (
            <Text strong style={{ color: c.danger }}>
              {dueWords(item, today)}
            </Text>
          )
        )}
      </View>
      {done ? (
        <Button kind="text" label="Undo" about={about} onPress={onUndo} />
      ) : (
        <>
          {item.kind === 'plan' && (
            <Button
              kind="text"
              label="Skip"
              about={about}
              onPress={() => onFinish('Skipped', { ...care, outcome: 'skipped' })}
            />
          )}
          <Button
            kind="standard"
            icon="check"
            label="Done"
            about={about}
            onPress={() => onFinish('Done', care)}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  job: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    borderTopWidth: 1,
  },
});

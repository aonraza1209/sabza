// Today on phones: tap the photos of the plants you checked, then log them all in one go.
import type { CareItem, PlanItem } from '@core';
import { useSelector } from '@legendapp/state/react';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { PlantRow } from '@/lib/data/rows';
import { PhotoGrid, PhotoTile, tileLine } from '@/lib/plants/PhotoTile';
import { soilCheck } from '@/lib/plants/words';
import { photosAcross } from '@/theme/layout';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { BarActions } from '@/ui/Frame';
import { Segments } from '@/ui/Segments';
import { Text } from '@/ui/Text';
import { JobsSheet } from './JobsSheet';
import { withLeaving, type Gone } from './leaving';
import { LongerCheck } from './LongerCheck';
import { useLogChecks } from './useLogCare';
import { dryQuestion, dueWords, plural } from './words';

type Outcome = 'done' | 'still_wet';
type Part = 'water' | 'other';

interface Props {
  water: readonly PlanItem[];
  other: readonly CareItem[];
  plants: ReadonlyMap<string, PlantRow>;
  today: string;
}

/** Many plants get shorter photos, so they still fit one screen. */
const ratioFor = (plants: number) => (plants > 9 ? 1.95 : plants > 6 ? 1.55 : 1.25);

export function PhotoBoard({ water, other, plants, today }: Props) {
  const [part, setPart] = useState<Part>('water');
  // Plants checked just now keep their places, so the photos don't jump about.
  const [checked, setChecked] = useState<readonly Gone<Outcome>[]>([]);
  const rows = withLeaving(water, checked).filter((row) => plants.has(row.item.plantId));
  const both = rows.length > 0 && other.length > 0;
  const shown = both ? part : rows.length ? 'water' : 'other';
  return (
    <View style={{ gap: space.sm }}>
      {both && (
        <Segments<Part>
          label="Show"
          options={[
            ['water', `Watering ${water.length}`],
            ['other', `Other jobs ${other.length}`],
          ]}
          value={part}
          onChange={setPart}
        />
      )}
      {shown === 'water' && rows.length > 0 && (
        <Checks
          rows={rows}
          water={water}
          plants={plants}
          today={today}
          onChecked={(items, outcome) =>
            setChecked((before) => [
              ...before.filter((b) => !items.some((i) => i.plantId === b.item.plantId)),
              ...items.map((item) => ({
                item,
                at: rows.findIndex((row) => row.item.plantId === item.plantId),
                how: outcome,
              })),
            ])
          }
        />
      )}
      {shown === 'other' && other.length > 0 && (
        <Jobs items={other} plants={plants} today={today} />
      )}
    </View>
  );
}

function Checks({
  rows,
  water,
  plants,
  today,
  onChecked,
}: {
  rows: readonly { item: CareItem; leaving?: Outcome }[];
  water: readonly PlanItem[];
  plants: ReadonlyMap<string, PlantRow>;
  today: string;
  onChecked: (items: readonly PlanItem[], outcome: Outcome) => void;
}) {
  const c = useTheme();
  const store = useHousehold();
  const care = useSelector(() => store.care());
  const { width } = useWindowDimensions();
  const logChecks = useLogChecks();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const chosen = water.filter((item) => picked.has(item.plantId));
  const toggle = (id: string) =>
    setPicked((before) => {
      const after = new Set(before);
      if (!after.delete(id)) after.add(id);
      return after;
    });
  const log = (outcome: Outcome) => {
    onChecked(chosen, outcome);
    logChecks(chosen.map(({ plantId, planId }) => ({ plantId, planId })), outcome); // prettier-ignore
    setPicked(new Set());
  };
  const byPlant = new Map(rows.map((row) => [row.item.plantId, row]));
  const across = photosAcross(width, rows.length);
  const about = plural(chosen.length, 'plant');
  return (
    <View style={{ gap: space.sm }}>
      {water.length > 0 && (
        <View style={styles.hint}>
          <Text style={{ color: c.muted, flex: 1 }}>Tap the plants you checked</Text>
          {water.length > 1 && chosen.length < water.length && (
            <Button
              kind="text"
              label="Select all"
              onPress={() => setPicked(new Set(water.map((item) => item.plantId)))}
            />
          )}
        </View>
      )}
      <PhotoGrid
        plants={rows.map((row) => plants.get(row.item.plantId)!)}
        across={across}
        tile={(plant) => {
          const { item, leaving } = byPlant.get(plant.id)!;
          const on = !leaving && picked.has(plant.id);
          const late = item.kind === 'plan' && item.status === 'overdue' && !leaving;
          return (
            <PhotoTile
              plant={plant}
              ratio={across === 2 ? 1 : ratioFor(rows.length)}
              role="button"
              {...{ 'aria-pressed': on }}
              disabled={!!leaving}
              selected={on}
              faded={!!leaving}
              mark={
                leaving
                  ? leaving === 'done'
                    ? { icon: 'drop', word: 'Watered', filled: true }
                    : { icon: 'check', word: 'Still wet' }
                  : on
                    ? { icon: 'check', word: 'Selected' }
                    : null
              }
              onPress={() => toggle(plant.id)}
            >
              <Text style={[tileLine, { color: c.muted }]}>
                {leaving ? soilCheck(care, plant.id, today)?.text : dryQuestion(plant)}
              </Text>
              {late && item.kind === 'plan' && (
                <Text strong style={[tileLine, { color: c.danger }]}>
                  {dueWords(item, today)}
                </Text>
              )}
            </PhotoTile>
          );
        }}
      />
      {water.map((item) => {
        const plant = plants.get(item.plantId);
        return plant && <LongerCheck key={item.planId} item={item} plant={plant} today={today} />;
      })}
      {chosen.length > 0 && (
        <BarActions label="Log the selected plants">
          <View style={{ flex: 1.4 }}>
            <Button
              round
              icon="drop"
              label={`Watered ${chosen.length}`}
              onPress={() => log('done')}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              round
              kind="text"
              label="Still wet"
              about={about}
              onPress={() => log('still_wet')}
            />
          </View>
          <Button round kind="text" label="Clear" onPress={() => setPicked(new Set())} />
        </BarActions>
      )}
    </View>
  );
}

function Jobs({
  items,
  plants,
  today,
}: {
  items: readonly CareItem[];
  plants: ReadonlyMap<string, PlantRow>;
  today: string;
}) {
  // prettier-ignore
  const c = useTheme();
  const { width } = useWindowDimensions();
  // What was to do when the sheet opened: rows stay put while they are ticked off.
  const [open, setOpen] = useState<{ plant: PlantRow; items: readonly CareItem[] } | null>(null);
  const byPlant = new Map<string, CareItem[]>();
  for (const item of items)
    if (plants.has(item.plantId))
      byPlant.set(item.plantId, [...(byPlant.get(item.plantId) ?? []), item]);
  return (
    <>
      <PhotoGrid
        plants={[...byPlant.keys()].map((id) => plants.get(id)!)}
        across={photosAcross(width, byPlant.size)}
        tile={(plant) => {
          const own = byPlant.get(plant.id)!;
          const late = own.some((item) => item.kind === 'plan' && item.status === 'overdue');
          return (
            <PhotoTile
              plant={plant}
              ratio={ratioFor(byPlant.size)}
              role="button"
              {...{ 'aria-haspopup': 'dialog' }}
              onPress={() => setOpen({ plant, items: own })}
            >
              <Text strong={late} style={[tileLine, { color: late ? c.danger : c.muted }]}>
                {plural(own.length, 'job')}
                {late ? ', late' : ''}
              </Text>
            </PhotoTile>
          );
        }}
      />
      {open && <JobsSheet {...open} today={today} onClose={() => setOpen(null)} />}
    </>
  );
}

const styles = StyleSheet.create({
  hint: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
});

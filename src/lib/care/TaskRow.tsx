// One thing to do today: photo, name, a line of guidance, and what to press when it's done.
import type { CareItem } from '@core';
import { useSelector } from '@legendapp/state/react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { LogCare } from '@/lib/data/household';
import type { PlantRow } from '@/lib/data/rows';
import { PlantPhoto } from '@/lib/plants/PlantPhoto';
import { feedOf, feedWords } from '@/lib/schedule/words';
import { breakpoint, motion, radius, space, type } from '@/theme/tokens';
import { css, eased, useStill } from '@/theme/useMotion';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import type { Leaving } from './leaving';
import { PlantLink } from './PlantLink';
import { useLogCare } from './useLogCare';
import { dueWords, guidance, taskName } from './words';

export function TaskRow({
  item,
  plant,
  today,
  leaving,
  onLeave,
}: {
  item: CareItem;
  plant: PlantRow;
  today: string;
  /** Set once it is done, while the row closes. */
  leaving?: Leaving | undefined;
  onLeave: (how: Leaving) => void;
}) {
  const c = useTheme();
  const store = useHousehold();
  const still = useStill();
  const log = useLogCare();
  const logCare = (care: LogCare, how: Leaving = 'closing') => {
    onLeave(how);
    log(care);
  };
  const done = !!leaving;
  const feed = useSelector(() => {
    if (item.kind !== 'plan' || item.taskType !== 'fertilise') return '';
    const row = store.plansOf(plant.id).find((p) => p.id === item.planId);
    return row ? feedWords(feedOf(row, store.fertilisers()), plant) : '';
  });
  const phone = useWindowDimensions().width <= breakpoint.phone;
  const plan = item.kind === 'plan' ? { plantId: plant.id, planId: item.planId } : null;
  const water = item.kind === 'plan' && item.taskType === 'water';
  const about = water
    ? plant.name
    : `${item.kind === 'job' ? item.label : taskName(item)}, ${plant.name}`;

  const actions = !plan
    ? [<Button key="done" kind="standard" icon="check" label="Done" about={about} done={done} onPress={() => item.kind === 'job' && logCare({ plantId: plant.id, jobId: item.jobId })} />] // prettier-ignore
    : water
      ? [
          <Button key="done" icon="drop" label="Watered" about={about} done={leaving === 'filled'} onPress={() => logCare(plan, 'filled')} />, // prettier-ignore
          <Button key="wet" kind="standard" label="Still wet" about={about} done={done} onPress={() => logCare({ ...plan, outcome: 'still_wet' })} />, // prettier-ignore
        ]
      : [
          <Button key="done" kind="standard" icon="check" label="Done" about={about} done={done} onPress={() => logCare(plan)} />, // prettier-ignore
          <Button key="skip" kind="text" label="Skip" about={about} done={done} onPress={() => logCare({ ...plan, outcome: 'skipped' })} />, // prettier-ignore
        ];

  // Grid rows can shrink to nothing whatever the height, which plain heights can't.
  const closing = [
    css({ gridTemplateRows: leaving ? '0fr' : '1fr', gridTemplateColumns: 'minmax(0, 1fr)' }),
    { opacity: leaving ? 0 : 1 },
    !still &&
      eased('grid-template-rows, opacity', motion.close, leaving === 'filled' ? motion.fill : 0),
  ];

  return (
    <View role="listitem" style={[css({ display: 'grid' }), closing]}>
      <View style={[styles.inside, leaving && { overflow: 'hidden', minHeight: 0 }]}>
        <View style={[styles.row, { borderColor: c.line }, phone && { flexWrap: 'wrap' }]}>
          <View style={{ width: phone ? 52 : 56 }}>
            <PlantPhoto plant={plant} alt="" ratio={1} corners={radius.md} leaf={26} />
          </View>
          <View style={styles.words}>
            <PlantLink id={plant.id} name={plant.name} />
            <Text style={[styles.line, { color: c.muted }]}>
              {guidance(item, plant, today, feed)}
            </Text>
            {item.kind === 'plan' && item.status === 'overdue' && (
              <Text strong style={[styles.line, { color: c.danger }]}>
                {dueWords(item, today)}
              </Text>
            )}
          </View>
          <View style={[styles.actions, phone && { width: '100%' }]}>
            {actions.map((action) => (
              <View key={action.key} style={phone && { flex: 1 }}>
                {action}
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Room for focus outlines while the closing row is clipped.
  inside: { marginHorizontal: -6, paddingHorizontal: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    rowGap: 10,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  words: { flex: 1, minWidth: 0 },
  line: { fontSize: type.body, lineHeight: 22 },
  actions: { flexDirection: 'row', gap: space.sm },
});

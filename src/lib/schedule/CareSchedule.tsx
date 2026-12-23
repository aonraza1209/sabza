// A plant's care schedule: every task, when it is next, and the way in to change it.
import { feedingPlanFor, type PlanItem } from '@core';
import { useSelector } from '@legendapp/state/react';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dueWords, TASK_NAMES } from '@/lib/care/words';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { feedingFields } from '@/lib/data/household';
import type { CarePlanRow, PlantRow } from '@/lib/data/rows';
import { formatDay } from '@/lib/plants/words';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { useSay } from '@/ui/Messages';
import { Heading, Text } from '@/ui/Text';
import { PlanForm } from './PlanForm';
import { everyWords, feedingWords, feedOf, feedWords } from './words';

/** 'today', 'in 5 days', '1 Mar 2027' */
const whenWords = (item: PlanItem, today: string) => {
  const words = dueWords(item, today);
  return words[0]!.toLowerCase() + words.slice(1);
};

export function CareSchedule({ plant, today }: { plant: PlantRow; today: string }) {
  const c = useTheme();
  const store = useHousehold();
  const say = useSay();
  const plans = useSelector(() => store.plansOf(plant.id));
  const fertilisers = useSelector(() => store.fertilisers());
  const care = useSelector(() => store.care());
  const [editing, setEditing] = useState<CarePlanRow | 'new' | null>(null);
  const next = (plan: CarePlanRow) =>
    care.find((i): i is PlanItem => i.kind === 'plan' && i.planId === plan.id);

  const feedPlan = plans.find((p) => p.task_type === 'fertilise');
  // Offered only while the feeding plan has never been set.
  const offer = feedPlan && !feedPlan.feed_strength ? feedingPlanFor(plant.species ?? '') : null;
  const accept = () => {
    if (!feedPlan || !offer) return;
    const { summer_days, winter_days, active_months } = feedPlan;
    store.updatePlan(feedPlan.id, feedingFields(offer));
    say(`${plant.name}: feeding plan updated`, () =>
      store.updatePlan(feedPlan.id, {
        summer_days,
        winter_days,
        active_months: [...(active_months ?? [])],
        feed_strength: null,
        feed_tip: '',
      }),
    );
  };

  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.title}>
        <Heading level={2}>Care schedule</Heading>
        <Button kind="text" label="Add a task" onPress={() => setEditing('new')} />
      </View>
      {offer && (
        <View style={[styles.offer, { backgroundColor: c.surface }]}>
          <Text>
            <Text strong>Suggested feeding for {plant.species}:</Text> {feedingWords(offer)}.
          </Text>
          <Button kind="standard" label="Use this feeding plan" onPress={accept} />
        </View>
      )}
      <View role="list">
        {plans.map((plan) => {
          const name = plan.custom_label ?? TASK_NAMES[plan.task_type];
          const item = next(plan);
          const boosted = plan.boost_days && plan.boost_until && plan.boost_until > today;
          const mix =
            plan.task_type === 'fertilise' ? feedWords(feedOf(plan, fertilisers), plant) : '';
          return (
            <View key={plan.id} role="listitem" style={[styles.row, { borderColor: c.line }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text strong>
                  {name}
                  {item ? `: ${whenWords(item, today)}` : ''}
                </Text>
                <Text style={{ color: c.muted }}>
                  {everyWords(plan.winter_days, plan.summer_days, plan.active_months ?? [])}
                  {boosted
                    ? `. Every ${plan.boost_days} days until ${formatDay(plan.boost_until!, today)}`
                    : ''}
                </Text>
                {!!mix && <Text>{mix}</Text>}
              </View>
              <Button kind="text" label="Change" about={name} onPress={() => setEditing(plan)} />
            </View>
          );
        })}
      </View>
      {editing && (
        <PlanForm
          plant={plant}
          {...(editing === 'new' ? {} : { plan: editing })}
          onClose={() => setEditing(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  offer: { borderRadius: radius.md, padding: space.md, gap: space.sm, alignItems: 'flex-start' },
  row: {
    borderTopWidth: 1,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
});

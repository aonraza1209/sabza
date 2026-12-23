// Change one task in a plant's care schedule, or add one.
import {
  ALL_MONTHS,
  feedAmount,
  feedForm,
  feedingPlanFor,
  planForm,
  TASK_TYPES,
  type FeedFormInput,
  type PlanFormInput,
  type TaskType,
} from '@core';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { fieldErrors } from '@/lib/auth/validation';
import { TASK_NAMES } from '@/lib/care/words';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { PlanFields } from '@/lib/data/household';
import type { CarePlanRow, PlantRow } from '@/lib/data/rows';
import { formatDay } from '@/lib/plants/words';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { DateField } from '@/ui/DateField';
import { Field } from '@/ui/Field';
import { useSay } from '@/ui/Messages';
import { Months } from '@/ui/Months';
import { Notice } from '@/ui/Notice';
import { Select } from '@/ui/Select';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useFertiliser } from './useFertiliser';
import { amountWords, feedingWords, feedWords } from './words';

interface Props {
  plant: PlantRow;
  /** Leave out to add a task. */
  plan?: CarePlanRow;
  onClose: () => void;
}
type Strength = FeedFormInput['strength'];
const strengthOf = (percent: number | null | undefined): Strength =>
  percent === 25 || percent === 50 || percent === 100 ? (String(percent) as Strength) : '';

export function PlanForm({ plant, plan, onClose }: Props) {
  const c = useTheme();
  const store = useHousehold();
  const say = useSay();
  const today = store.today();
  const [task, setTask] = useState<TaskType>(plan?.task_type ?? 'custom');
  const [values, setValues] = useState<PlanFormInput>({
    label: plan?.custom_label ?? '',
    winterDays: String(plan?.winter_days ?? 30),
    summerDays: String(plan?.summer_days ?? 30),
    months: [...(plan?.active_months?.length ? plan.active_months : ALL_MONTHS)],
    startOn: plan?.start_on ?? today,
  });
  const [feed, setFeed] = useState<FeedFormInput>({
    strength: strengthOf(plan?.feed_strength),
    feedMl: String(plan?.feed_ml ?? ''),
    tip: plan?.feed_tip ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fertiliser = useFertiliser(plan?.fertiliser_id ?? null);

  useEffect(() => {
    if (Platform.OS === 'web' && Object.keys(errors).length)
      document.querySelector<HTMLElement>('[role=dialog] [aria-invalid=true]')?.focus();
  }, [errors]);

  const have = store.plansOf(plant.id).map((p) => p.task_type);
  const water = task === 'water';
  const feeding = task === 'fertilise';
  // The first date only matters until the task is logged. After that the log decides.
  const started =
    !!plan &&
    store.log(plant.id).some((e) => e.care_plan_id === plan.id && e.outcome !== 'still_wet');
  const boosted = plan?.boost_days && plan.boost_until && plan.boost_until > today;

  const set = <K extends keyof PlanFormInput>(key: K, value: PlanFormInput[K]) =>
    setValues((v) => ({ ...v, [key]: value }));
  const field = (key: 'label' | 'winterDays' | 'summerDays') => ({
    value: values[key],
    onChangeText: (v: string) => set(key, v),
    error: errors[key],
    autoComplete: 'off' as const,
  });

  const suggested = feeding ? feedingPlanFor(plant.species ?? '') : null;
  const useSuggested = () => {
    if (!suggested) return;
    const days = String(suggested.days);
    setValues((v) => ({ ...v, winterDays: days, summerDays: days, months: [...suggested.months] }));
    setFeed((f) => ({ ...f, strength: strengthOf(suggested.strength), tip: suggested.tip }));
  };
  const amount = feedAmount(plant.pot_width_cm ?? null, plant.has_drainage ?? null);
  const typedFeed = feedForm.safeParse(feed);
  const mix =
    feeding && typedFeed.success
      ? feedWords({ ...typedFeed.data, fertiliser: fertiliser.feed }, plant)
      : '';

  const save = () => {
    const checked = planForm(task).safeParse(values);
    const fertiliserFine = !feeding || fertiliser.check();
    const problems = {
      ...(checked.success ? {} : fieldErrors(checked.error)),
      ...(!feeding || typedFeed.success ? {} : fieldErrors(typedFeed.error)),
      ...(fertiliserFine ? {} : { fertiliser: 'Fix the fertiliser.' }),
    };
    setErrors(problems);
    if (!checked.success || Object.keys(problems).length) return;
    const { label, winterDays, summerDays, months, startOn } = checked.data;
    const used = feeding ? fertiliser.save() : null;
    const after: PlanFields = {
      custom_label: label,
      winter_days: winterDays,
      summer_days: summerDays,
      active_months: months,
      start_on: startOn,
      ...(used && typedFeed.success
        ? {
            fertiliser_id: used.id,
            feed_strength: typedFeed.data.strength,
            feed_ml: typedFeed.data.feedMl,
            feed_tip: typedFeed.data.tip,
          }
        : {}),
    };
    const name = (label ?? TASK_NAMES[task]).toLowerCase();
    onClose();
    if (!plan) {
      const id = store.addPlan(plant.id, task, after);
      return say(`${plant.name}: ${name} added`, () => {
        store.removePlan(id);
        used?.undo?.();
      });
    }
    // Send only what changed, so another person's edit to something else survives.
    const same = (key: keyof PlanFields) =>
      JSON.stringify(after[key] ?? '') === JSON.stringify(plan[key] ?? '');
    const changed = (Object.keys(after) as (keyof PlanFields)[]).filter((key) => !same(key));
    if (!changed.length && !used?.undo) return;
    const pick = (from: PlanFields): PlanFields =>
      Object.fromEntries(
        changed.map((key) => [key, from[key] ?? (key === 'feed_tip' ? '' : key === 'active_months' ? [] : null)]), // prettier-ignore
      );
    const before = pick(plan);
    if (changed.length) store.updatePlan(plan.id, pick(after));
    say(`${plant.name}: ${name} updated`, () => {
      if (changed.length) store.updatePlan(plan.id, before);
      used?.undo?.();
    });
  };
  const remove = (row: CarePlanRow) => {
    store.removePlan(row.id);
    onClose();
    const name = (row.custom_label ?? TASK_NAMES[row.task_type]).toLowerCase();
    say(`${plant.name}: ${name} removed. Its history is kept.`, () => store.restorePlan(row.id));
  };

  return (
    <Sheet title={plan ? (plan.custom_label ?? TASK_NAMES[task]) : 'Add a task'} onClose={onClose}>
      {!plan && (
        <Select
          label="Task"
          options={[
            ['custom', 'Your own task'],
            ...TASK_TYPES.filter((t) => t !== 'custom' && !have.includes(t)).map(
              (t) => [t, TASK_NAMES[t]] as const,
            ),
          ]}
          value={task}
          onChange={setTask}
        />
      )}
      {task === 'custom' && (
        <Field label="Task name" hint="Such as turn the pot" {...field('label')} />
      )}
      {suggested && (
        <View style={{ gap: space.sm, alignItems: 'flex-start' }}>
          <Text>
            Suggested for {plant.species}: {feedingWords(suggested)}.
          </Text>
          <Button kind="standard" label="Fill in the suggested plan" onPress={useSuggested} />
        </View>
      )}
      {boosted && (
        <Text style={{ color: c.muted }}>
          Every {plan.boost_days} days until {formatDay(plan.boost_until!, today)}. After that, the
          days below count.
        </Text>
      )}
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-end' }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Field
            label={water ? 'Soil check in winter (days)' : 'Days between, in winter'}
            inputMode="numeric"
            {...field('winterDays')}
          />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Field
            label={water ? 'Soil check in summer (days)' : 'Days between, in summer'}
            inputMode="numeric"
            {...field('summerDays')}
          />
        </View>
      </View>
      <Text style={{ color: c.muted }}>Summer is May to October.</Text>
      {!water && (
        <Months
          label="Months"
          value={values.months}
          onChange={(v) => set('months', v)}
          error={errors.months}
        />
      )}
      {!started && !water && (
        <DateField
          label="First date"
          value={values.startOn}
          onChangeText={(v) => set('startOn', v)}
          error={errors.startOn}
        />
      )}
      {feeding && (
        <>
          {fertiliser.fields}
          <Choice<Strength>
            label="Strength, compared with the label"
            options={[
              ['', 'Not set'],
              ['25', 'Quarter'],
              ['50', 'Half'],
              ['100', 'Full'],
            ]}
            value={feed.strength}
            onChange={(strength) => setFeed((f) => ({ ...f, strength }))}
          />
          <Field
            label="Mixed feed to give, in ml (optional)"
            hint={
              amount
                ? `Leave empty for about ${amountWords(amount)}, from the pot’s width.${plant.has_drainage == null ? ' Give half if the pot has no drainage hole.' : ''}`
                : 'Leave empty to work it out from the pot’s width. Add the width with Edit, under Details.'
            }
            inputMode="numeric"
            autoComplete="off"
            value={feed.feedMl}
            onChangeText={(feedMl) => setFeed((f) => ({ ...f, feedMl }))}
            error={errors.feedMl}
          />
          <Field
            label="Tip (optional)"
            multiline
            value={feed.tip}
            onChangeText={(tip) => setFeed((f) => ({ ...f, tip }))}
            error={errors.tip}
          />
          {!!mix && <Notice>{mix}</Notice>}
          <Text style={{ color: c.muted }}>
            Pour slowly, stop when it starts to run out of the bottom, and empty the saucer. Stop
            feeding if a white crust or brown tips appear. After repotting, feeding waits six weeks.
          </Text>
        </>
      )}
      {Object.keys(errors).length > 0 && (
        <Notice problem>Some details need fixing. See the notes above.</Notice>
      )}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button kind="standard" label="Cancel" onPress={onClose} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Save" onPress={save} />
        </View>
      </View>
      {plan && !water && (
        <Button kind="text" label="Remove this task" onPress={() => remove(plan)} />
      )}
    </Sheet>
  );
}

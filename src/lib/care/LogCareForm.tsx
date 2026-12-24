// Log care that isn't on today's list, or was done on an earlier day. Also changes an entry.
import {
  careForm,
  TASK_TYPES,
  type CareFormInput,
  type CareFormOutput,
  type TaskType,
} from '@core';
import { useSelector } from '@legendapp/state/react';
import { useState } from 'react';
import { View } from 'react-native';
import { fieldErrors } from '@/lib/auth/validation';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { CareEventRow } from '@/lib/data/rows';
import { feedOf, feedWords } from '@/lib/schedule/words';
import { space } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { DateField } from '@/ui/DateField';
import { Field } from '@/ui/Field';
import { Notice } from '@/ui/Notice';
import { Select } from '@/ui/Select';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useChangeEntry, useLogCare } from './useLogCare';
import { TASK_NAMES } from './words';

const TASKS = TASK_TYPES.map((t) => [t, TASK_NAMES[t]] as const);

interface Props {
  plantId?: string;
  /** An entry in the log, to change or delete it. */
  entry?: CareEventRow;
  onClose: () => void;
}

export function LogCareForm({ plantId, entry, onClose }: Props) {
  const store = useHousehold();
  const logCare = useLogCare();
  const changeEntry = useChangeEntry();
  const plants = store.plants().filter((p) => !p.archived_at || p.id === entry?.plant_id);
  // A one-off job belongs to its plant, so only the rest of its entry can change.
  const job = entry?.task_type === 'job';
  const ownName = entry ? store.ownName(entry) : null;
  const [values, setValues] = useState<CareFormInput>({
    plantId: entry?.plant_id ?? plantId ?? plants[0]?.id ?? '',
    taskType: !entry ? 'water' : entry.task_type === 'job' ? 'custom' : entry.task_type,
    outcome: entry?.outcome ?? 'done',
    done_on: entry?.done_on ?? store.today(),
    amount_ml: `${entry?.amount_ml ?? ''}`,
    notes: entry?.notes ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof CareFormInput>(name: K, value: CareFormInput[K]) =>
    setValues((v) => ({ ...v, [name]: value }));

  // The plant's own tasks are chosen by plan, because several can share the type "custom".
  const [planId, setPlanId] = useState((!job && entry?.care_plan_id) || '');
  const plans = useSelector(() => store.plansOf(values.plantId));
  const own = plans.filter((p) => p.task_type === 'custom');
  const chosen = own.find((p) => p.id === planId);
  // A task of their own that was removed keeps its name here.
  const same = entry?.plant_id === values.plantId && values.taskType === 'custom';
  const removed = same && !!planId && !chosen ? ownName : null;
  const tasks = TASKS.map(([t, name]) => [t, (t === 'custom' && removed) || name] as const);
  const feedPlan =
    !entry && values.taskType === 'fertilise' && plans.find((p) => p.task_type === 'fertilise');
  const plant = plants.find((p) => p.id === values.plantId);
  const mix = useSelector(() =>
    feedPlan && plant ? feedWords(feedOf(feedPlan, store.fertilisers()), plant) : '',
  );

  const water = values.taskType === 'water';
  const watered = water && values.outcome === 'done';
  const chooseTask = (choice: string) => {
    const ownTask = own.find((p) => p.id === choice);
    const taskType = ownTask ? 'custom' : (choice as TaskType);
    setPlanId(ownTask?.id ?? '');
    setValues((v) => ({
      ...v,
      taskType,
      outcome: taskType !== 'water' && v.outcome === 'still_wet' ? 'done' : v.outcome,
    }));
  };
  const save = () => {
    // An amount typed before changing to another task is hidden, so it doesn't count.
    const checked = careForm(store.today()).safeParse(
      watered ? values : { ...values, amount_ml: '' },
    );
    setErrors(checked.success ? {} : fieldErrors(checked.error));
    if (!checked.success) return;
    onClose();
    const care = checked.data;
    if (entry) return change(entry, care);
    logCare({ ...care, ...(chosen ? { planId: chosen.id } : {}) });
  };
  const change = (row: CareEventRow, care: CareFormOutput) => {
    const moved = !job && (care.plantId !== row.plant_id || care.taskType !== row.task_type || (chosen?.id ?? null) !== ownPlan(row)); // prettier-ignore
    // An amount that the form doesn't show stays, unless the entry is now about something else.
    const keepsAmount = !watered && !moved && care.outcome === row.outcome;
    const after = {
      outcome: care.outcome,
      done_on: care.done_on,
      amount_ml: keepsAmount ? (row.amount_ml ?? null) : care.amount_ml,
      notes: care.notes,
    };
    // Send only what changed, so another person's edit to something else survives.
    const changed = Object.fromEntries(
      Object.entries(after).filter(([k, v]) => (v || null) !== (row[k as keyof typeof after] || null)), // prettier-ignore
    );
    if (!moved && !Object.keys(changed).length) return;
    const task = { plantId: care.plantId, taskType: care.taskType, planId: chosen?.id };
    changeEntry.update(row, moved ? { ...changed, ...task } : changed);
  };
  /** The plan of an entry for a task of their own, as the form compares it. */
  const ownPlan = (row: CareEventRow) =>
    removed || row.task_type !== 'custom' ? null : (row.care_plan_id ?? null);

  return (
    <Sheet title={entry ? 'Edit entry' : 'Log care'} onClose={onClose}>
      {job ? (
        <Text>
          <Text strong>{plant?.name}:</Text> {ownName ?? 'One-off job'}
        </Text>
      ) : (
        <>
          <Select
            label="Plant"
            options={plants.map((p) => [p.id, p.name] as const)}
            value={values.plantId}
            onChange={(v) => set('plantId', v)}
          />
          <Select<string>
            label="What you did"
            options={[...tasks, ...own.map((p) => [p.id, p.custom_label ?? ''] as const)]}
            value={chosen?.id ?? values.taskType}
            onChange={chooseTask}
          />
        </>
      )}
      {!!mix && values.outcome === 'done' && <Notice>{mix}</Notice>}
      <Choice
        label="Result"
        options={[
          ['done', water ? 'Watered' : 'Done'],
          ...(water ? [['still_wet', 'Still wet'] as const] : []),
          ['skipped', 'Skipped'],
        ]}
        value={values.outcome}
        onChange={(v) => set('outcome', v)}
      />
      <DateField
        label="Date"
        value={values.done_on}
        max={store.today()}
        onChangeText={(v) => set('done_on', v)}
        error={errors.done_on}
      />
      {watered && (
        <Field
          label="Water in ml (optional)"
          inputMode="numeric"
          autoComplete="off"
          value={values.amount_ml}
          onChangeText={(v) => set('amount_ml', v)}
          error={errors.amount_ml}
        />
      )}
      <Field
        label="Note (optional)"
        multiline
        value={values.notes}
        onChangeText={(v) => set('notes', v)}
        error={errors.notes}
      />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button kind="standard" label="Cancel" onPress={onClose} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Save" onPress={save} />
        </View>
      </View>
      {entry && (
        <Button
          kind="text"
          label="Delete entry"
          onPress={() => {
            onClose();
            changeEntry.remove(entry);
          }}
        />
      )}
    </Sheet>
  );
}

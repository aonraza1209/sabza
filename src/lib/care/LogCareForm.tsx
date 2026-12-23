// Log care that isn't on today's list, or was done on an earlier day.
import { careForm, TASK_TYPES, type CareFormInput, type TaskType } from '@core';
import { useSelector } from '@legendapp/state/react';
import { useState } from 'react';
import { View } from 'react-native';
import { fieldErrors } from '@/lib/auth/validation';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { feedOf, feedWords } from '@/lib/schedule/words';
import { space } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { DateField } from '@/ui/DateField';
import { Field } from '@/ui/Field';
import { Notice } from '@/ui/Notice';
import { Select } from '@/ui/Select';
import { Sheet } from '@/ui/Sheet';
import { useLogCare } from './useLogCare';
import { TASK_NAMES } from './words';

const TASKS = TASK_TYPES.map((t) => [t, TASK_NAMES[t]] as const);

export function LogCareForm({ plantId, onClose }: { plantId?: string; onClose: () => void }) {
  const store = useHousehold();
  const logCare = useLogCare();
  const plants = store.plants().filter((p) => !p.archived_at);
  const [values, setValues] = useState<CareFormInput>({
    plantId: plantId ?? plants[0]?.id ?? '',
    taskType: 'water',
    outcome: 'done',
    done_on: store.today(),
    amount_ml: '',
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof CareFormInput>(name: K, value: CareFormInput[K]) =>
    setValues((v) => ({ ...v, [name]: value }));

  // The plant's own tasks are chosen by plan, because several can share the type "custom".
  const [planId, setPlanId] = useState('');
  const plans = useSelector(() => store.plansOf(values.plantId));
  const own = plans.filter((p) => p.task_type === 'custom');
  const chosen = own.find((p) => p.id === planId);
  const feedPlan =
    values.taskType === 'fertilise' && plans.find((p) => p.task_type === 'fertilise');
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
    logCare({ ...checked.data, ...(chosen ? { planId: chosen.id } : {}) });
  };

  return (
    <Sheet title="Log care" onClose={onClose}>
      <Select
        label="Plant"
        options={plants.map((p) => [p.id, p.name] as const)}
        value={values.plantId}
        onChange={(v) => set('plantId', v)}
      />
      <Select<string>
        label="What you did"
        options={[...TASKS, ...own.map((p) => [p.id, p.custom_label ?? ''] as const)]}
        value={chosen?.id ?? values.taskType}
        onChange={chooseTask}
      />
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
    </Sheet>
  );
}

// Log care that isn't on today's list, or was done on an earlier day.
import { careForm, TASK_TYPES, type CareFormInput, type TaskType } from '@core';
import { useState } from 'react';
import { View } from 'react-native';
import { fieldErrors } from '@/lib/auth/validation';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { space } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { DateField } from '@/ui/DateField';
import { Field } from '@/ui/Field';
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

  const water = values.taskType === 'water';
  const watered = water && values.outcome === 'done';
  const chooseTask = (taskType: TaskType) =>
    setValues((v) => ({
      ...v,
      taskType,
      outcome: taskType !== 'water' && v.outcome === 'still_wet' ? 'done' : v.outcome,
    }));
  const save = () => {
    // An amount typed before changing to another task is hidden, so it doesn't count.
    const checked = careForm(store.today()).safeParse(
      watered ? values : { ...values, amount_ml: '' },
    );
    setErrors(checked.success ? {} : fieldErrors(checked.error));
    if (!checked.success) return;
    onClose();
    logCare(checked.data);
  };

  return (
    <Sheet title="Log care" onClose={onClose}>
      <Select
        label="Plant"
        options={plants.map((p) => [p.id, p.name] as const)}
        value={values.plantId}
        onChange={(v) => set('plantId', v)}
      />
      <Select label="What you did" options={TASKS} value={values.taskType} onChange={chooseTask} />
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

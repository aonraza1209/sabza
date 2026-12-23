// Choose a fertiliser, or type in a new one with the dose on its label.
import { fertiliserForm, type FertiliserFormInput } from '@core';
import { useState } from 'react';
import { fieldErrors } from '@/lib/auth/validation';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { FertiliserFields } from '@/lib/data/household';
import type { FertiliserRow } from '@/lib/data/rows';
import { Choice } from '@/ui/Choice';
import { Field } from '@/ui/Field';
import { Select } from '@/ui/Select';
import type { Feed } from './words';

const NEW = 'new';
const BLANK: FertiliserFormInput = { name: '', dose: '', unit: 'ml' };
const typed = (f: FertiliserRow | undefined): FertiliserFormInput =>
  f
    ? { name: f.name, dose: String(f.label_dose ?? ''), unit: f.dose_unit === 'g' ? 'g' : 'ml' }
    : BLANK;

export function useFertiliser(startId: string | null) {
  const store = useHousehold();
  const [rows] = useState(() => store.fertilisers());
  const start = rows.find((f) => f.id === startId);
  const [id, setId] = useState(start?.id ?? '');
  const [values, setValues] = useState(() => typed(start));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const checked = fertiliserForm.safeParse(values);
  const set = <K extends keyof FertiliserFormInput>(key: K, value: FertiliserFormInput[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  return {
    /** What is typed so far, for showing the amounts. */
    feed: (id && checked.success ? checked.data : null) satisfies Feed['fertiliser'],
    check: (): boolean => {
      setErrors(id && !checked.success ? fieldErrors(checked.error) : {});
      return !id || checked.success;
    },
    /** Call after `check`. Returns the chosen fertiliser and how to undo any change to it. */
    save: (): { id: string | null; undo?: () => void } => {
      if (!id || !checked.success) return { id: null };
      const { name, dose, unit } = checked.data;
      const fields: FertiliserFields = { name, label_dose: dose, dose_unit: unit };
      if (id === NEW) {
        const added = store.addFertiliser(fields);
        return { id: added, undo: () => store.removeFertiliser(added) };
      }
      const row = rows.find((f) => f.id === id)!;
      const before: FertiliserFields = {
        name: row.name,
        label_dose: row.label_dose ?? null,
        dose_unit: row.dose_unit,
      };
      if (JSON.stringify(before) === JSON.stringify(fields)) return { id };
      store.updateFertiliser(id, fields);
      return { id, undo: () => store.updateFertiliser(id, before) };
    },
    fields: (
      <>
        <Select
          label="Fertiliser"
          options={[
            ['', 'Not chosen yet'],
            ...rows.map((f) => [f.id, f.name] as const),
            [NEW, 'Add a fertiliser…'],
          ]}
          value={id}
          onChange={(next) => {
            setId(next);
            setValues(typed(rows.find((f) => f.id === next)));
            setErrors({});
          }}
        />
        {id !== '' && (
          <>
            <Field
              label="Fertiliser name"
              autoComplete="off"
              value={values.name}
              onChangeText={(v) => set('name', v)}
              error={errors.name}
            />
            <Field
              label="Label’s dose for 1 litre of water"
              hint={`Use the houseplant dose. If the label says 10 for 2 litres, type 5.${id === NEW ? '' : ' A change here counts for every plant that gets this fertiliser.'}`}
              inputMode="decimal"
              autoComplete="off"
              value={values.dose}
              onChangeText={(v) => set('dose', v)}
              error={errors.dose}
            />
            <Choice
              label="Measured in"
              options={[
                ['ml', 'ml'],
                ['g', 'grams'],
              ]}
              value={values.unit}
              onChange={(v) => set('unit', v)}
            />
          </>
        )}
      </>
    ),
  };
}

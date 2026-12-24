// Add or edit a plant.
import { plantDetailsForm, type PlantDetails, type PlantDetailsInput } from '@core';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { fieldErrors } from '@/lib/auth/validation';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { PlantRow } from '@/lib/data/rows';
import { space } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { DateField } from '@/ui/DateField';
import { Field } from '@/ui/Field';
import { useSay } from '@/ui/Messages';
import { Notice } from '@/ui/Notice';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useTheme } from '@/theme/useTheme';
import { SpotChoice } from './LightForm';

interface Props {
  /** Leave out to add one. */
  plant?: PlantRow;
  onClose: () => void;
  /** Offers to start from a photo. */
  onUsePhoto?: () => void;
  onAdded?: (id: string) => void;
  onUndoAdd?: () => void;
}

const BLANK: PlantDetailsInput = {
  name: '',
  species: '',
  location: '',
  light: '',
  pot: '',
  pot_width_cm: '',
  notes: '',
  dry_to: 'top',
  winterDays: '10',
  summerDays: '7',
  repotted_on: '',
  has_drainage: '',
  condition: '',
  about: '',
  safety: '',
  soil: '',
  pruning: '',
};
/** The longer texts, which a plan drafted from a photo fills in. */
const GUIDE = [
  ['about', 'About this plant'],
  ['safety', 'Children and pets'],
  ['soil', 'Soil and repotting'],
  ['pruning', 'Pruning'],
] as const;

export function PlantForm({ plant, onClose, onUsePhoto, onAdded, onUndoAdd }: Props) {
  const c = useTheme();
  const store = useHousehold();
  const say = useSay();
  const water = plant && store.plansOf(plant.id).find((p) => p.task_type === 'water');
  const [values, setValues] = useState<PlantDetailsInput>(() =>
    plant
      ? {
          name: plant.name,
          species: plant.species ?? '',
          location: plant.location ?? '',
          light: plant.light ?? '',
          pot: plant.pot ?? '',
          pot_width_cm: String(plant.pot_width_cm ?? ''),
          notes: plant.notes ?? '',
          dry_to: plant.dry_to ?? 'top',
          winterDays: String(water?.winter_days ?? BLANK.winterDays),
          summerDays: String(water?.summer_days ?? BLANK.summerDays),
          repotted_on: plant.repotted_on ?? '',
          has_drainage: plant.has_drainage == null ? '' : plant.has_drainage ? 'yes' : 'no',
          condition: plant.condition ?? '',
          about: plant.about ?? '',
          safety: plant.safety ?? '',
          soil: plant.soil ?? '',
          pruning: plant.pruning ?? '',
        }
      : BLANK,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Take the person to the first field that needs fixing. The form is longer than a phone's screen.
  useEffect(() => {
    if (Platform.OS === 'web' && Object.keys(errors).length)
      document.querySelector<HTMLElement>('[role=dialog] [aria-invalid=true]')?.focus();
  }, [errors]);

  const set = (name: keyof PlantDetailsInput) => (value: string) =>
    setValues((v) => ({ ...v, [name]: value }));
  const field = (name: keyof PlantDetailsInput) => ({
    value: values[name],
    onChangeText: set(name),
    error: errors[name],
  });

  const add = ({ winterDays, summerDays, light, ...typed }: PlantDetails) => {
    const { about, safety, soil, pruning, ...fields } = typed; // not asked here
    const id = store.addPlant(
      { ...fields, ...(light ? { light } : {}), condition_on: fields.condition && store.today() },
      { winterDays, summerDays },
    );
    onClose();
    onAdded?.(id);
    say(`${fields.name} added`, () => {
      onUndoAdd?.();
      store.removePlant(id);
    });
  };
  const edit = (row: PlantRow, { winterDays, summerDays, ...typed }: PlantDetails) => {
    const after: Partial<PlantRow> = { ...typed };
    if (typed.condition !== (row.condition ?? null))
      after.condition_on = typed.condition && store.today();
    // Send only what changed, so another person's edit to something else survives.
    const changed = (Object.keys(after) as (keyof PlantRow)[]).filter(
      (key) => (after[key] ?? '') !== (row[key] ?? ''),
    );
    const pick = (from: Partial<PlantRow>) =>
      Object.fromEntries(
        changed.map((key) => [key, from[key] ?? (GUIDE.some(([g]) => g === key) ? '' : null)]),
      );
    const before = pick(row);
    if (changed.length) store.updatePlant(row.id, pick(after));
    const days =
      water && (water.winter_days !== winterDays || water.summer_days !== summerDays)
        ? { winter_days: water.winter_days, summer_days: water.summer_days }
        : null;
    if (water && days) store.updatePlan(water.id, { winter_days: winterDays, summer_days: summerDays }); // prettier-ignore
    onClose();
    if (!changed.length && !days) return;
    say(`${typed.name} updated`, () => {
      if (changed.length) store.updatePlant(row.id, before);
      if (water && days) store.updatePlan(water.id, days);
    });
  };
  const save = () => {
    const checked = plantDetailsForm(store.today()).safeParse(values);
    setErrors(checked.success ? {} : fieldErrors(checked.error));
    if (!checked.success) return;
    if (plant) edit(plant, checked.data);
    else add(checked.data);
  };
  const archive = (row: PlantRow) => {
    const to = !row.archived_at;
    store.archivePlant(row.id, to);
    onClose();
    say(to ? `${row.name} archived. Its history is kept.` : `${row.name} restored`, () =>
      store.archivePlant(row.id, !to),
    );
  };

  return (
    <Sheet title={plant ? 'Edit plant' : 'Add plant'} onClose={onClose}>
      {onUsePhoto && (
        <View style={{ gap: space.xs }}>
          <Button kind="standard" icon="leaf" label="Use a photo" onPress={onUsePhoto} />
          <Text style={{ color: c.muted }}>
            Sabza suggests which plant it is and drafts its care plan. Or fill it in yourself:
          </Text>
        </View>
      )}
      <Field label="Name" autoComplete="off" autoFocus {...field('name')} />
      <Field label="Type" hint="Such as golden pothos" autoComplete="off" {...field('species')} />
      <Field label="Place" hint="Such as living room" autoComplete="off" {...field('location')} />
      <SpotChoice value={values.light} onChange={set('light')} />
      <Field label="Pot" autoComplete="off" {...field('pot')} />
      <Field
        label="Pot width (cm)"
        hint="Across the top. Used for how much feed to give."
        inputMode="numeric"
        autoComplete="off"
        {...field('pot_width_cm')}
      />
      <Pair>
        <Field label="Soil check in winter (days)" inputMode="numeric" {...field('winterDays')} />
        <Field label="Soil check in summer (days)" inputMode="numeric" {...field('summerDays')} />
      </Pair>
      <Choice
        label="Water when this much soil is dry"
        options={[
          ['top', 'Top 2–3 cm'],
          ['half', 'Top half'],
        ]}
        value={values.dry_to}
        onChange={set('dry_to')}
      />
      <Choice
        label="Condition"
        options={[
          ['', 'Not set'],
          ['good', 'Good'],
          ['fair', 'Fair'],
          ['poor', 'Poor'],
        ]}
        value={values.condition}
        onChange={set('condition')}
      />
      <Choice
        label="Drainage holes"
        options={[
          ['', 'Not checked'],
          ['yes', 'Yes'],
          ['no', 'No'],
        ]}
        value={values.has_drainage}
        onChange={set('has_drainage')}
      />
      <DateField label="Last repotted" max={store.today()} {...field('repotted_on')} />
      <Field label="Notes" multiline {...field('notes')} />
      {plant &&
        GUIDE.map(([key, label]) => <Field key={key} label={label} multiline {...field(key)} />)}
      {Object.keys(errors).length > 0 && (
        <Notice problem>Some details need fixing. See the notes above.</Notice>
      )}
      <Pair>
        <Button kind="standard" label="Cancel" onPress={onClose} />
        <Button label="Save" onPress={save} />
      </Pair>
      {plant && (
        <Button
          kind="text"
          label={plant.archived_at ? 'Restore plant' : 'Archive plant'}
          onPress={() => archive(plant)}
        />
      )}
    </Sheet>
  );
}

function Pair({ children }: { children: [React.ReactNode, React.ReactNode] }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-end' }}>
      <View style={{ flex: 1, minWidth: 0 }}>{children[0]}</View>
      <View style={{ flex: 1, minWidth: 0 }}>{children[1]}</View>
    </View>
  );
}

// Change the light where a plant stands, and the light it needs.
import { lightForm, lightNeedsFor, type LightFormInput, type LightLevel, type LightNeeds } from '@core'; // prettier-ignore
import { useState } from 'react';
import { View } from 'react-native';
import { fieldErrors } from '@/lib/auth/validation';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { PlantRow } from '@/lib/data/rows';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { Field } from '@/ui/Field';
import { useSay } from '@/ui/Messages';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { LIGHT_CHOICES, needsOf, SPOT_HINTS } from './light';

const NOT_SET = ['', 'Not set'] as const;
type LightFields = Pick<
  PlantRow,
  'light' | 'light_best' | 'light_lowest' | 'light_strongest' | 'light_tip'
>;
const typed = (needs: LightNeeds | null): Omit<LightFormInput, 'spot'> => ({
  best: needs?.best ?? '',
  lowest: needs?.lowest ?? 'low',
  strongest: needs?.strongest ?? 'bright',
  tip: needs?.tip ?? '',
});
const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);

export function LightForm({ plant, onClose }: { plant: PlantRow; onClose: () => void }) {
  const c = useTheme();
  const store = useHousehold();
  const say = useSay();
  const usual = lightNeedsFor(plant.species ?? '');
  const [values, setValues] = useState<LightFormInput>({
    spot: plant.light ?? '',
    ...typed(needsOf(plant)),
  });
  // Mostly people come to say where it stands. A known type's needs stay folded away.
  const [open, setOpen] = useState(!usual);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (change: Partial<LightFormInput>) => setValues((v) => ({ ...v, ...change }));
  const { spot, ...needs } = values;

  const save = () => {
    const checked = lightForm.safeParse(values);
    setErrors(checked.success ? {} : fieldErrors(checked.error));
    if (!checked.success) return;
    // The usual needs aren't stored, so a plant follows its type until someone changes them.
    const own = usual && same(typed(checked.data.needs), typed(usual)) ? null : checked.data.needs;
    const before: LightFields = {
      light: plant.light ?? null,
      light_best: plant.light_best ?? null,
      light_lowest: plant.light_lowest ?? null,
      light_strongest: plant.light_strongest ?? null,
      light_tip: plant.light_tip ?? '',
    };
    const after: LightFields = {
      light: checked.data.spot,
      light_best: own?.best ?? null,
      light_lowest: own?.lowest ?? null,
      light_strongest: own?.strongest ?? null,
      light_tip: own?.tip ?? '',
    };
    onClose();
    if (same(before, after)) return;
    // The spot and the needs are sent apart, so another person's edit to the other one survives.
    const { light: spotBefore, ...needsBefore } = before;
    const { light: spotAfter, ...needsAfter } = after;
    const moved = spotBefore !== spotAfter;
    const changed = !same(needsBefore, needsAfter);
    const part = (light: LightLevel | null, rest: Omit<LightFields, 'light'>) => ({
      ...(moved ? { light } : {}),
      ...(changed ? rest : {}),
    });
    store.updatePlant(plant.id, part(spotAfter, needsAfter));
    say(`${plant.name}: light updated`, () =>
      store.updatePlant(plant.id, part(spotBefore, needsBefore)),
    );
  };

  return (
    <Sheet title="Light" onClose={onClose}>
      <SpotChoice value={spot} onChange={(v) => set({ spot: v })} />
      {!open && (
        <Button kind="standard" label="Change what it needs" onPress={() => setOpen(true)} />
      )}
      {open && (
        <Choice<LightFormInput['best']>
          label="Best light for it"
          options={usual ? LIGHT_CHOICES : [NOT_SET, ...LIGHT_CHOICES]}
          value={needs.best}
          onChange={(best) => set({ best })}
        />
      )}
      {open && !!needs.best && (
        <>
          <Choice<LightLevel>
            label="Darkest it copes with"
            options={LIGHT_CHOICES}
            value={needs.lowest}
            onChange={(lowest) => set({ lowest })}
          />
          {!!errors.lowest && <Problem>{errors.lowest}</Problem>}
          <Choice<LightLevel>
            label="Strongest it copes with"
            options={LIGHT_CHOICES}
            value={needs.strongest}
            onChange={(strongest) => set({ strongest })}
          />
          {!!errors.strongest && <Problem>{errors.strongest}</Problem>}
          <Field
            label="Light tip (optional)"
            multiline
            value={needs.tip}
            onChangeText={(tip) => set({ tip })}
            error={errors.tip}
          />
        </>
      )}
      {open && usual && !same(needs, typed(usual)) && (
        <Button
          kind="text"
          label={`Use the usual for ${plant.species}`}
          onPress={() => set(typed(usual))}
        />
      )}
      {!usual && !needs.best && (
        <Text style={{ color: c.muted }}>
          Sabza doesn’t know this plant’s type yet. Choose its best light to be told when a spot
          doesn’t suit it.
        </Text>
      )}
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

function Problem({ children }: { children: string }) {
  const c = useTheme();
  return (
    <Text role="alert" style={{ color: c.danger }}>
      {children}
    </Text>
  );
}

/** The light where it stands, with how to tell. Also in the Add and Edit plant form. */
export function SpotChoice(props: {
  value: LightLevel | '';
  onChange: (value: LightLevel | '') => void;
}) {
  const c = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Choice<LightLevel | ''>
        label="Light where it stands"
        options={[NOT_SET, ...LIGHT_CHOICES]}
        {...props}
      />
      <Text style={{ color: c.muted }}>{SPOT_HINTS[props.value]}</Text>
    </View>
  );
}

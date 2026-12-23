// Set up feeding for every plant at once: the fertiliser, the pot widths and the suggested plans.
import { feedingPlanFor, potWidth } from '@core';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { feedingFields, type PlanFields } from '@/lib/data/household';
import { plural } from '@/lib/care/words';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { Field } from '@/ui/Field';
import { useSay } from '@/ui/Messages';
import { Notice } from '@/ui/Notice';
import { Sheet } from '@/ui/Sheet';
import { Heading, Text } from '@/ui/Text';
import { useFertiliser } from './useFertiliser';
import { everyWords, feedingWords } from './words';

export function FeedingPlans() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button kind="standard" label="Set up feeding" onPress={() => setOpen(true)} />
      {open && <FeedingSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function FeedingSheet({ onClose }: { onClose: () => void }) {
  const c = useTheme();
  const store = useHousehold();
  const say = useSay();
  const [rows] = useState(() =>
    store
      .plants()
      .filter((p) => !p.archived_at)
      .flatMap((plant) => {
        const plan = store.plansOf(plant.id).find((p) => p.task_type === 'fertilise');
        if (!plan) return [];
        return [{ plant, plan, offer: plan.feed_strength ? null : feedingPlanFor(plant.species ?? '') }]; // prettier-ignore
      }),
  );
  const [widths, setWidths] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map(({ plant }) => [plant.id, String(plant.pot_width_cm ?? '')])),
  );
  const [keep, setKeep] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fertiliser = useFertiliser(
    rows.find(({ plan }) => plan.fertiliser_id)?.plan.fertiliser_id ??
      store.fertilisers()[0]?.id ??
      null,
  );
  useEffect(() => {
    if (Platform.OS === 'web' && Object.keys(errors).length)
      document.querySelector<HTMLElement>('[role=dialog] [aria-invalid=true]')?.focus();
  }, [errors]);

  const save = () => {
    const problems: Record<string, string> = {};
    const typed = new Map<string, number | null>();
    for (const { plant } of rows) {
      const width = potWidth.safeParse(widths[plant.id]);
      if (width.success) typed.set(plant.id, width.data);
      else problems[plant.id] = width.error.issues[0]!.message;
    }
    if (!fertiliser.check()) problems.fertiliser = 'Fix the fertiliser.';
    setErrors(problems);
    if (Object.keys(problems).length) return;

    const used = fertiliser.save();
    const undo: (() => void)[] = [];
    const touched = new Set<string>();
    for (const { plant, plan, offer } of rows) {
      const width = typed.get(plant.id) ?? null;
      const oldWidth = plant.pot_width_cm ?? null;
      if (width !== oldWidth) {
        store.updatePlant(plant.id, { pot_width_cm: width });
        undo.push(() => store.updatePlant(plant.id, { pot_width_cm: oldWidth }));
        touched.add(plant.id);
      }
      const take = offer && !keep[plant.id];
      const after: PlanFields = {
        ...(take ? feedingFields(offer) : {}),
        // Only plants on a feeding plan, and never in place of a fertiliser chosen for one.
        ...(used.id && !plan.fertiliser_id && (take || plan.feed_strength)
          ? { fertiliser_id: used.id }
          : {}),
      };
      if (!Object.keys(after).length) continue;
      const before: PlanFields = {
        ...(take
          ? {
              summer_days: plan.summer_days,
              winter_days: plan.winter_days,
              active_months: [...(plan.active_months ?? [])],
              feed_strength: null,
              feed_tip: '',
            }
          : {}),
        ...(after.fertiliser_id ? { fertiliser_id: null } : {}),
      };
      store.updatePlan(plan.id, after);
      undo.push(() => store.updatePlan(plan.id, before));
      touched.add(plant.id);
    }
    if (used.undo) undo.push(used.undo);
    onClose();
    if (undo.length)
      say(
        touched.size ? `Feeding set up for ${plural(touched.size, 'plant')}` : 'Fertiliser saved',
        () => undo.forEach((step) => step()),
      );
  };

  return (
    <Sheet title="Set up feeding" onClose={onClose}>
      <Text>
        A balanced liquid houseplant fertiliser suits all the suggested plans. Plants that already
        have a different fertiliser keep it.
      </Text>
      {fertiliser.fields}
      {rows.map(({ plant, plan, offer }) => (
        <View
          key={plant.id}
          role="group"
          aria-label={plant.name}
          style={{ gap: space.sm, borderTopWidth: 1, borderColor: c.line, paddingTop: space.md }}
        >
          <Heading level={2} style={{ fontSize: 18 }}>
            {plant.name}
          </Heading>
          {offer ? (
            <>
              <Text>
                Now: {everyWords(plan.winter_days, plan.summer_days, plan.active_months ?? [])}.
                {'\n'}Suggested: {feedingWords(offer)}.
              </Text>
              <Choice
                label="Feeding plan"
                options={[
                  ['new', 'Use suggested'],
                  ['keep', 'Keep as it is'],
                ]}
                value={keep[plant.id] ? 'keep' : 'new'}
                onChange={(v) => setKeep((k) => ({ ...k, [plant.id]: v === 'keep' }))}
              />
            </>
          ) : (
            <Text style={{ color: c.muted }}>
              {plan.feed_strength
                ? feedingWords({ strength: plan.feed_strength, days: plan.summer_days, months: plan.active_months ?? [] }) // prettier-ignore
                : 'No suggestion for this type. Set it on the plant’s page'}
              .
            </Text>
          )}
          <Field
            label="Pot width (cm)"
            inputMode="numeric"
            autoComplete="off"
            value={widths[plant.id] ?? ''}
            onChangeText={(v) => setWidths((w) => ({ ...w, [plant.id]: v }))}
            error={errors[plant.id]}
          />
        </View>
      ))}
      <Text style={{ color: c.muted }}>
        Measure across the top of the pot. You can leave widths empty and add them later.
      </Text>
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
    </Sheet>
  );
}

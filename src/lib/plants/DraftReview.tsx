// The drafted plan for a new plant. Short to read, and every part can be changed before it is saved.
import {
  draftForm,
  draftFrom,
  plantTypeOf,
  type AiPlan,
  type DraftInput,
  type LightLevel,
} from '@core';
import { useState, type PropsWithChildren } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { fieldErrors } from '@/lib/auth/validation';
import { waterRule } from '@/lib/care/words';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { useFertiliser } from '@/lib/schedule/useFertiliser';
import { everyWords, feedWords } from '@/lib/schedule/words';
import { radius, space, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { Field } from '@/ui/Field';
import { useSay } from '@/ui/Messages';
import { Months } from '@/ui/Months';
import { Notice } from '@/ui/Notice';
import { Text } from '@/ui/Text';
import { LIGHT_CHOICES, LIGHT_NAMES, needsWords } from './light';
import { SpotChoice } from './LightForm';
import { plantFromDraft } from './saveDraft';

/** Which part to open when a field in it needs fixing. */
const PARTS = {
  about: ['about', 'safety', 'species'],
  water: ['winterDays', 'summerDays', 'dry_to'],
  light: ['light', 'best', 'lowest', 'strongest', 'tip', 'lightTip'],
  pot: ['pot_width_cm', 'has_drainage'],
  soil: ['soil', 'repotDays'],
  feed: ['fertiliser', 'feedDays', 'feedMonths', 'strength', 'feedTip'],
  pruning: ['pruning', 'pruneDays', 'pruneMonths'],
} as const;
type Part = keyof typeof PARTS;
const YES_NO = [
  ['yes', 'Yes'],
  ['no', 'No'],
] as const;

interface Props {
  plan: AiPlan;
  species: string;
  light: LightLevel | '';
  photo: { blob: Blob; url: string };
  /** Why the name may be wrong. Empty when both services agreed. */
  doubt: string;
  onBack: () => void;
  onClose: () => void;
  onAdded: (id: string) => void;
  onUndoAdd: () => void;
}

export function DraftReview({ plan, species, light, photo, doubt, ...done }: Props) {
  const c = useTheme();
  const store = useHousehold();
  const say = useSay();
  const [values, setValues] = useState<DraftInput>(() => draftFrom(plan, species, light));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<readonly Part[]>([]);
  const [saving, setSaving] = useState(false);
  // With one fertiliser in the house, it is most likely the one.
  const [only] = useState(() => {
    const all = store.fertilisers();
    return all.length === 1 ? all[0]!.id : null;
  });
  const fertiliser = useFertiliser(only);

  const set = <K extends keyof DraftInput>(key: K, value: DraftInput[K]) =>
    setValues((v) => ({ ...v, [key]: value }));
  type TextKey = { [K in keyof DraftInput]: string extends DraftInput[K] ? K : never }[keyof DraftInput]; // prettier-ignore
  const field = (key: TextKey) => ({
    value: values[key],
    onChangeText: (v: string) => set(key, v),
    error: errors[key],
    autoComplete: 'off' as const,
  });
  const part = (name: Part) => ({
    open: open.includes(name),
    onOpen: () => setOpen((o) => (o.includes(name) ? o.filter((p) => p !== name) : [...o, name])),
  });

  const add = async () => {
    const checked = draftForm(store.today()).safeParse(values);
    const fertiliserFine = values.feeds === 'no' || fertiliser.check();
    const problems = {
      ...(checked.success ? {} : fieldErrors(checked.error)),
      ...(fertiliserFine ? {} : { fertiliser: 'Fix the fertiliser.' }),
    };
    setErrors(problems);
    if (!checked.success || !fertiliserFine) {
      const wrong = (Object.keys(PARTS) as Part[]).filter((p) => PARTS[p].some((f) => f in problems)); // prettier-ignore
      return setOpen((o) => [...new Set([...o, ...wrong])]);
    }
    setSaving(true);
    const used = checked.data.feed ? fertiliser.save() : null;
    const id = store.addPlant(...plantFromDraft(checked.data, used?.id ?? null, store.today()));
    await store.setPhoto(id, photo.blob);
    done.onClose();
    done.onAdded(id);
    say(`${checked.data.plant.name} added`, () => {
      done.onUndoAdd();
      store.removePlant(id);
      used?.undo?.();
    });
  };

  const known = !!plantTypeOf(species);
  const pot = {
    pot_width_cm: Number(values.pot_width_cm) || null,
    has_drainage: values.has_drainage === '' ? null : values.has_drainage === 'yes',
    condition: null,
  };
  const feeds = values.feeds === 'yes';
  const prunes = values.prunes === 'yes';
  const every = (days: string, months: readonly number[] = []) =>
    everyWords(Number(days), Number(days), months);
  const needs = values.best
    ? needsWords({ best: values.best, lowest: values.lowest, strongest: values.strongest, tip: '' })
    : [];
  const product = known ? 'a balanced liquid houseplant fertiliser, such as 20-20-20' : plan.feed?.product; // prettier-ignore

  return (
    <>
      <View style={styles.top}>
        <Image
          source={{ uri: photo.url }}
          aria-label="Your photo"
          style={styles.photo}
          resizeMode="cover"
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text strong>{values.species}</Text>
          <Text style={{ color: c.muted, fontSize: type.small, lineHeight: 20 }}>
            A draft. Nothing is saved until you add the plant.
          </Text>
        </View>
      </View>
      {!!doubt && <Notice problem>{doubt}</Notice>}
      <Field label="Name" {...field('name')} />
      <Field label="Place" hint="Such as living room" {...field('location')} />

      <Section title="About this plant" {...part('about')} read={values.about}>
        <Field label="Type" {...field('species')} />
        <Field label="Description" multiline {...field('about')} />
        <Field label="Children and pets" multiline {...field('safety')} />
      </Section>
      {!open.includes('about') && !!values.safety && (
        <View style={{ gap: space.xs }}>
          <Text strong>Children and pets</Text>
          <Text>{values.safety}</Text>
        </View>
      )}
      <Section
        title="Water"
        {...part('water')}
        read={`Check the soil ${lower(everyWords(Number(values.winterDays), Number(values.summerDays)))}. ${waterRule(values)}`}
      >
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
          onChange={(v) => set('dry_to', v)}
        />
      </Section>
      <Section
        title="Light"
        {...part('light')}
        read={[
          ...needs.map(([a, b]) => `${a}: ${lower(b)}.`),
          values.lightTip,
          values.light && `Its spot: ${lower(LIGHT_NAMES[values.light])}.`,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <SpotChoice value={values.light} onChange={(v) => set('light', v)} />
        <Choice<LightLevel | ''>
          label="Best light for it"
          options={[['', 'Not set'], ...LIGHT_CHOICES]}
          value={values.best}
          onChange={(v) => set('best', v)}
        />
        {!!values.best && (
          <>
            <Choice<LightLevel>
              label="Darkest it copes with"
              options={LIGHT_CHOICES}
              value={values.lowest}
              onChange={(v) => set('lowest', v)}
            />
            <Problem>{errors.lowest}</Problem>
            <Choice<LightLevel>
              label="Strongest it copes with"
              options={LIGHT_CHOICES}
              value={values.strongest}
              onChange={(v) => set('strongest', v)}
            />
            <Problem>{errors.strongest}</Problem>
            <Field label="Light tip (optional)" multiline {...field('lightTip')} />
          </>
        )}
      </Section>
      <Section
        title="Pot"
        {...part('pot')}
        read={[
          pot.pot_width_cm ? `${pot.pot_width_cm} cm wide.` : 'Width not measured yet. Add it to see how much feed to give.', // prettier-ignore
          pot.has_drainage === null ? '' : pot.has_drainage ? 'Has drainage holes.' : 'No drainage holes.', // prettier-ignore
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <Field
          label="Pot width (cm)"
          hint="Across the top."
          inputMode="numeric"
          {...field('pot_width_cm')}
        />
        <Choice
          label="Drainage holes"
          options={[['', 'Not checked'], ...YES_NO]}
          value={values.has_drainage}
          onChange={(v) => set('has_drainage', v)}
        />
      </Section>
      <Section
        title="Soil and repotting"
        {...part('soil')}
        read={`${values.soil} ${newPotWords(Number(values.repotDays))}`.trim()}
      >
        <Field label="Soil mix, and when to repot" multiline {...field('soil')} />
        <Field label="Days between repottings" inputMode="numeric" {...field('repotDays')} />
      </Section>
      <Section
        title="Fertiliser"
        {...part('feed')}
        read={
          feeds
            ? [
                `${every(values.feedDays, values.feedMonths)}.`,
                feedWords({ strength: Number(values.strength) || null, feedMl: null, tip: values.feedTip, fertiliser: fertiliser.feed }, pot), // prettier-ignore
                product && !fertiliser.feed ? `Suggested: ${lower(product)}.` : '',
              ]
                .filter(Boolean)
                .join(' ')
            : 'Not fed.'
        }
      >
        <Choice
          label="Feed this plant"
          options={YES_NO}
          value={values.feeds}
          onChange={(v) => set('feeds', v)}
        />
        {feeds && (
          <>
            {!!product && <Text style={{ color: c.muted }}>Suggested: {lower(product)}.</Text>}
            {fertiliser.fields}
            <Choice<DraftInput['strength']>
              label="Strength, compared with the label"
              options={[
                ['', 'Not set'],
                ['25', 'Quarter'],
                ['50', 'Half'],
                ['100', 'Full'],
              ]}
              value={values.strength}
              onChange={(v) => set('strength', v)}
            />
            <Field label="Days between feeds" inputMode="numeric" {...field('feedDays')} />
            <Months
              label="Months to feed in"
              value={values.feedMonths}
              onChange={(v) => set('feedMonths', v)}
              error={errors.feedMonths}
            />
            <Field label="Feeding tip (optional)" multiline {...field('feedTip')} />
          </>
        )}
      </Section>
      <Section
        title="Pruning"
        {...part('pruning')}
        read={[
          values.pruning,
          prunes ? `Look at it ${lower(every(values.pruneDays, values.pruneMonths))}.` : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <Field label="When and how to prune" multiline {...field('pruning')} />
        <Choice
          label="Put pruning in the schedule"
          options={YES_NO}
          value={values.prunes}
          onChange={(v) => set('prunes', v)}
        />
        {prunes && (
          <>
            <Field label="Days between pruning" inputMode="numeric" {...field('pruneDays')} />
            <Months
              label="Months to prune in"
              value={values.pruneMonths}
              onChange={(v) => set('pruneMonths', v)}
              error={errors.pruneMonths}
            />
          </>
        )}
      </Section>

      <Text style={{ color: c.muted }}>
        {known
          ? 'Sabza’s own sources give the light and fertiliser plan. AI wrote the rest'
          : 'AI wrote this draft'}
        {
          ' and can be wrong. Check with a vet or doctor before you rely on what it says about children and pets.'
        }
      </Text>
      {Object.keys(errors).length > 0 && (
        <Notice problem>Some details need fixing. See the notes above.</Notice>
      )}
      <Button label="Add plant" busy={saving} onPress={() => void add()} />
      <Button kind="standard" label="Choose another name" onPress={done.onBack} />
    </>
  );
}

/** A year or more reads better in years. */
function newPotWords(days: number): string {
  const years = Math.round(days / 365);
  const often = years < 1 ? everyWords(days, days) : years === 1 ? 'Every year' : `Every ${years} years`; // prettier-ignore
  return `Think about a new pot ${lower(often)}.`;
}
const lower = (text: string) => text && text[0]!.toLowerCase() + text.slice(1);

/** What the draft says, with its fields behind "Change". */
function Section({
  title,
  read,
  open,
  onOpen,
  children,
}: PropsWithChildren<{ title: string; read: string; open: boolean; onOpen: () => void }>) {
  const c = useTheme();
  return (
    <View style={[styles.section, { borderColor: c.line }]}>
      <View style={styles.title}>
        <Text strong style={{ flex: 1, minWidth: 0 }}>
          {title}
        </Text>
        <Button kind="text" label={open ? 'Close' : 'Change'} about={title} onPress={onOpen} />
      </View>
      {open ? children : <Text>{read || 'Nothing yet.'}</Text>}
    </View>
  );
}

function Problem({ children }: { children: string | undefined }) {
  const c = useTheme();
  if (!children) return null;
  return (
    <Text role="alert" style={{ color: c.danger }}>
      {children}
    </Text>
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

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  photo: { width: 96, height: 96, borderRadius: radius.md },
  section: { borderTopWidth: 1, paddingTop: space.xs, gap: space.sm },
  title: { flexDirection: 'row', alignItems: 'center', marginRight: -space.md },
});

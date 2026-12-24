// One plant's details, its care schedule, what to log for it and the care it has had.
import { useSelector } from '@legendapp/state/react';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { AskSheet } from '@/lib/ask/AskSheet';
import { Questions } from '@/lib/ask/Questions';
import { CareLog } from '@/lib/care/CareLog';
import { LogCareForm } from '@/lib/care/LogCareForm';
import { useLogCare } from '@/lib/care/useLogCare';
import { useHousehold, useUserId } from '@/lib/data/HouseholdProvider';
import { chooseFile, toPhoto } from '@/lib/data/image';
import type { PlantRow } from '@/lib/data/rows';
import { useToday } from '@/lib/data/useToday';
import { LIGHT_NAMES, needsOf, needsWords, spotNote } from '@/lib/plants/light';
import { LightForm } from '@/lib/plants/LightForm';
import { PlantForm } from '@/lib/plants/PlantForm';
import { PlantPhoto } from '@/lib/plants/PlantPhoto';
import { formatDay, soilCheck } from '@/lib/plants/words';
import { CareSchedule } from '@/lib/schedule/CareSchedule';
import { breakpoint, motion, radius, space } from '@/theme/tokens';
import { useStill } from '@/theme/useMotion';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { useSay } from '@/ui/Messages';
import { Page } from '@/ui/Page';
import { Segments } from '@/ui/Segments';
import { Heading, Text } from '@/ui/Text';

/** On phones the lower half shows one of these at a time. */
type Part = 'jobs' | 'schedule' | 'log' | 'light' | 'details';
const CONDITION = { good: 'Good', fair: 'Fair', poor: 'Poor' } as const;

export default function PlantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useHousehold();
  const plant = useSelector(() => store.plants().find((p) => p.id === id));
  return (
    <Page>
      <View style={{ alignItems: 'flex-start', marginLeft: -space.md }}>
        <Button
          kind="text"
          link
          icon="back"
          label="All plants"
          onPress={() => router.navigate('/plants')}
        />
      </View>
      {plant ? (
        <Details key={plant.id} plant={plant} />
      ) : (
        <>
          <Heading>That plant isn’t here</Heading>
          <Text>It may have been removed.</Text>
        </>
      )}
    </Page>
  );
}

function Details({ plant }: { plant: PlantRow }) {
  const c = useTheme();
  const store = useHousehold();
  const say = useSay();
  const wide = useWindowDimensions().width >= breakpoint.wide;
  const water = useSelector(() => store.plansOf(plant.id).find((p) => p.task_type === 'water'));
  const care = useSelector(() => store.care());
  const jobs = useSelector(() => store.jobsOf(plant.id));
  const loggedRepot = useSelector(
    () => store.log(plant.id).find((e) => e.task_type === 'repot' && e.outcome === 'done')?.done_on,
  );
  const [editing, setEditing] = useState(false);
  const [lighting, setLighting] = useState(false);
  const [logging, setLogging] = useState(false);
  /** A new question, or the id of an earlier one. */
  const [asking, setAsking] = useState<'new' | (string & {}) | null>(null);
  const userId = useUserId();
  const [busy, setBusy] = useState(false);
  const [watered, setWatered] = useState(false);
  const [part, setPart] = useState<Part>(jobs.length || plant.notes ? 'jobs' : 'schedule');
  const still = useStill();
  const logCare = useLogCare();
  const today = useToday();
  const check = soilCheck(care, plant.id, today);
  const good = plant.condition === 'good';

  const giveWater = (planId: string) => {
    logCare({ plantId: plant.id, planId });
    if (still) return;
    setWatered(true); // The drop fills, then empties again.
    setTimeout(() => setWatered(false), motion.fill + motion.close);
  };

  const changePhoto = async () => {
    const file = await chooseFile('image/jpeg,image/png,image/webp');
    if (!file) return;
    setBusy(true);
    const photo = await toPhoto(file);
    setBusy(false);
    if (!photo) return say('That photo can’t be opened here. Choose a JPG, PNG or WebP picture.');
    const before = plant.main_photo_path ?? null;
    await store.setPhoto(plant.id, photo);
    say('Photo saved', () => store.updatePlant(plant.id, { main_photo_path: before }));
  };

  const repotted = [plant.repotted_on, loggedRepot]
    .filter((day) => !!day)
    .sort()
    .at(-1);
  const facts: [string, string][] = [
    ['Water when', plant.dry_to === 'half' ? 'The top half of the soil is dry' : 'The top 2–3 cm is dry'], // prettier-ignore
    ['Drainage holes', plant.has_drainage == null ? 'Not checked yet' : plant.has_drainage ? 'Yes' : 'No'], // prettier-ignore
    ['Pot width', plant.pot_width_cm ? `${plant.pot_width_cm} cm` : 'Not measured yet'],
    ['Place', plant.location || 'Not set'],
    ...(repotted ? [['Last repotted', formatDay(repotted, today)] as [string, string]] : []),
  ];

  const needs = needsOf(plant);
  const spot = spotNote(plant);
  const light: [string, string][] = [
    ...(needs ? needsWords(needs) : [['Best', 'Not known yet'] as [string, string]]),
    ['Light here', plant.light ? LIGHT_NAMES[plant.light] : 'Not chosen yet'],
  ];

  const name = (
    <View style={{ gap: space.xs, flexShrink: 1 }}>
      <Heading style={!wide && { fontSize: 26, lineHeight: 29 }}>{plant.name}</Heading>
      {!!(plant.species || plant.pot) && (
        <Text style={{ color: c.muted }}>
          {[plant.species, plant.pot].filter(Boolean).join(' · ')}
        </Text>
      )}
      {plant.condition && (
        <View style={styles.condition}>
          <Icon name={good ? 'check' : 'warn'} color={good ? c.primary : c.warning} />
          <Text strong style={{ color: good ? c.primary : c.warning, flexShrink: 1 }}>
            {CONDITION[plant.condition]} condition
            {plant.condition_on ? `, ${formatDay(plant.condition_on, today)}` : ''}
          </Text>
        </View>
      )}
      {spot?.mismatch && !plant.archived_at && <Text>{spot.text}</Text>}
    </View>
  );
  const notes = !!plant.notes && <Text>{plant.notes}</Text>;
  const next = (
    <View style={[styles.next, { backgroundColor: c.surface }]}>
      <Heading level={2} style={check?.late ? { color: c.danger } : undefined}>
        {plant.archived_at ? 'Archived' : (check?.text ?? 'No soil check set')}
      </Heading>
      {!plant.archived_at && (
        <View style={styles.actions}>
          {water && (
            <>
              <Button
                icon="drop"
                label="Watered"
                done={watered}
                onPress={() => giveWater(water.id)}
              />
              <Button
                kind="standard"
                label="Still wet"
                onPress={() =>
                  logCare({ plantId: plant.id, planId: water.id, outcome: 'still_wet' })
                }
              />
            </>
          )}
          <Button
            kind="standard"
            {...(wide ? { icon: 'ask' as const } : {})} // without it, three fit side by side
            label="Ask"
            about={plant.name}
            onPress={() => setAsking('new')}
          />
          {/* On phones, Log care at the top of the screen does the same for this plant. */}
          {wide && (
            <Button kind="standard" label="Log other care" onPress={() => setLogging(true)} />
          )}
        </View>
      )}
    </View>
  );
  const jobRows = jobs.map((job) => (
    <View key={job.id} style={[styles.job, { borderColor: c.line }]}>
      <Text style={{ flex: 1, minWidth: 0 }}>{job.label}</Text>
      <Button
        kind="standard"
        icon="check"
        label="Done"
        about={job.label}
        onPress={() => logCare({ plantId: plant.id, jobId: job.id })}
      />
    </View>
  ));
  const details = (
    <View style={{ gap: space.sm }}>
      <View style={styles.title}>
        <Heading level={2}>Details</Heading>
        <Button kind="text" label="Edit" onPress={() => setEditing(true)} />
      </View>
      <Facts facts={facts} />
    </View>
  );
  const lightNeeds = (
    <View style={{ gap: space.sm }}>
      <View style={styles.title}>
        <Heading level={2}>Light</Heading>
        <Button kind="text" label="Change" about="light" onPress={() => setLighting(true)} />
      </View>
      <Facts facts={light} />
      {spot && !spot.mismatch && <Text>{spot.text}.</Text>}
      {!!needs?.tip && <Text style={{ color: c.muted }}>{needs.tip}</Text>}
    </View>
  );
  const guide = (
    [
      ['About this plant', plant.about],
      ['Children and pets', plant.safety],
      ['Soil and repotting', plant.soil],
      ['Pruning', plant.pruning],
    ] as const
  ).flatMap(([name, text]) =>
    text
      ? [
          <View key={name} style={{ gap: space.xs }}>
            <Heading level={2}>{name}</Heading>
            <Text>{text}</Text>
          </View>,
        ]
      : [],
  );
  const careLog = (
    <View style={{ gap: space.sm }}>
      <Heading level={2}>Care log</Heading>
      <CareLog plantId={plant.id} today={today} />
    </View>
  );
  const questions = <Questions plantId={plant.id} today={today} onOpen={setAsking} />;
  const photoButton = (
    <Button
      kind="standard"
      label={plant.main_photo_path ? 'Change photo' : 'Add photo'}
      busy={busy}
      onPress={() => void changePhoto()}
    />
  );
  const forms = (
    <>
      {logging && <LogCareForm plantId={plant.id} onClose={() => setLogging(false)} />}
      {lighting && <LightForm plant={plant} onClose={() => setLighting(false)} />}
      {asking && (
        <AskSheet
          plant={plant}
          userId={userId}
          questionId={asking === 'new' ? undefined : asking}
          onClose={() => setAsking(null)}
        />
      )}
      {editing && <PlantForm plant={plant} onClose={() => setEditing(false)} />}
    </>
  );

  if (!wide)
    return (
      <View style={{ gap: space.md }}>
        <View style={styles.who}>
          <View style={{ width: 104 }}>
            <PlantPhoto plant={plant} alt={plant.name} ratio={1} corners={radius.lg} />
          </View>
          {name}
        </View>
        {next}
        <Segments<Part>
          label="Show"
          options={[
            ['jobs', jobs.length ? `Jobs ${jobs.length}` : 'Jobs'],
            ['schedule', 'Schedule'],
            ['log', 'Log'],
            ['light', 'Light'],
            ['details', 'Details'],
          ]}
          value={part}
          onChange={setPart}
        />
        {part === 'jobs' && (
          <View style={{ gap: space.sm }}>
            {notes}
            {jobRows}
            {!jobs.length && <Text style={{ color: c.muted }}>No one-off jobs to do.</Text>}
          </View>
        )}
        {part === 'schedule' && <CareSchedule plant={plant} today={today} />}
        {part === 'log' && (
          <>
            {questions}
            {careLog}
          </>
        )}
        {part === 'light' && lightNeeds}
        {part === 'details' && (
          <>
            {details}
            {photoButton}
            {guide}
          </>
        )}
        {forms}
      </View>
    );

  return (
    <View style={styles.beside}>
      <View style={styles.picture}>
        <PlantPhoto plant={plant} alt={plant.name} ratio={4 / 5} corners={radius.lg} />
        {photoButton}
      </View>
      <View style={{ gap: space.lg, flex: 1, minWidth: 0 }}>
        <View style={{ gap: space.xs }}>
          {name}
          {notes}
        </View>
        {next}
        {jobs.length > 0 && (
          <View style={{ gap: space.sm }}>
            <Heading level={2}>To do first</Heading>
            {jobRows}
          </View>
        )}
        <CareSchedule plant={plant} today={today} />
        {questions}
        {careLog}
        {lightNeeds}
        {details}
        {guide}
      </View>
      {forms}
    </View>
  );
}

function Facts({ facts }: { facts: readonly (readonly [string, string])[] }) {
  const c = useTheme();
  return facts.map(([fact, value]) => (
    <View key={fact} style={styles.fact}>
      <Text style={{ color: c.muted, width: 130 }}>{fact}</Text>
      <Text style={{ flex: 1 }}>{value}</Text>
    </View>
  ));
}

const styles = StyleSheet.create({
  beside: { flexDirection: 'row', gap: 48, alignItems: 'flex-start' },
  picture: { width: '36%', maxWidth: 380, gap: space.sm },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  condition: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  next: { borderRadius: radius.md, padding: space.md, gap: space.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  title: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  job: {
    borderTopWidth: 1,
    paddingTop: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  fact: { flexDirection: 'row', gap: space.md },
});

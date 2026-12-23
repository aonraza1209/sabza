// One plant's details, its care schedule and what to log for it. Its history joins in BUILD.md 7d.
import { useSelector } from '@legendapp/state/react';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { LogCareForm } from '@/lib/care/LogCareForm';
import { useLogCare } from '@/lib/care/useLogCare';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { chooseFile, toPhoto } from '@/lib/data/image';
import type { PlantRow } from '@/lib/data/rows';
import { useToday } from '@/lib/data/useToday';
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
import { Heading, Text } from '@/ui/Text';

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
  const [editing, setEditing] = useState(false);
  const [logging, setLogging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [watered, setWatered] = useState(false);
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

  const facts: [string, string][] = [
    ['Water when', plant.dry_to === 'half' ? 'The top half of the soil is dry' : 'The top 2–3 cm is dry'], // prettier-ignore
    ['Drainage holes', plant.has_drainage == null ? 'Not checked yet' : plant.has_drainage ? 'Yes' : 'No'], // prettier-ignore
    ['Pot width', plant.pot_width_cm ? `${plant.pot_width_cm} cm` : 'Not measured yet'],
    ['Place', plant.location || 'Not set'],
    ...(plant.repotted_on
      ? [['Last repotted', formatDay(plant.repotted_on, today)] as [string, string]]
      : []),
  ];

  return (
    <View style={wide ? styles.beside : { gap: space.lg }}>
      <View style={[{ gap: space.sm }, wide && styles.picture]}>
        <PlantPhoto plant={plant} alt={plant.name} ratio={wide ? 4 / 5 : 1.3} corners={radius.lg} />
        <Button
          kind="standard"
          label={plant.main_photo_path ? 'Change photo' : 'Add photo'}
          busy={busy}
          onPress={() => void changePhoto()}
        />
      </View>
      <View style={[{ gap: space.lg }, wide && { flex: 1, minWidth: 0 }]}>
        <View style={{ gap: space.xs }}>
          <Heading>{plant.name}</Heading>
          {!!(plant.species || plant.pot) && (
            <Text style={{ color: c.muted }}>
              {[plant.species, plant.pot].filter(Boolean).join(' · ')}
            </Text>
          )}
          {plant.condition && (
            <View style={styles.condition}>
              <Icon name={good ? 'check' : 'warn'} color={good ? c.primary : c.warning} />
              <Text strong style={{ color: good ? c.primary : c.warning }}>
                {CONDITION[plant.condition]} condition
                {plant.condition_on ? `, ${formatDay(plant.condition_on, today)}` : ''}
              </Text>
            </View>
          )}
          {!!plant.notes && <Text>{plant.notes}</Text>}
        </View>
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
              <Button kind="standard" label="Log other care" onPress={() => setLogging(true)} />
            </View>
          )}
        </View>
        {jobs.length > 0 && (
          <View style={{ gap: space.sm }}>
            <Heading level={2}>To do first</Heading>
            {jobs.map((job) => (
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
            ))}
          </View>
        )}
        <CareSchedule plant={plant} today={today} />
        <View style={{ gap: space.sm }}>
          <View style={styles.title}>
            <Heading level={2}>Details</Heading>
            <Button kind="text" label="Edit" onPress={() => setEditing(true)} />
          </View>
          {facts.map(([name, value]) => (
            <View key={name} style={styles.fact}>
              <Text style={{ color: c.muted, width: 130 }}>{name}</Text>
              <Text style={{ flex: 1 }}>{value}</Text>
            </View>
          ))}
        </View>
      </View>
      {logging && <LogCareForm plantId={plant.id} onClose={() => setLogging(false)} />}
      {editing && <PlantForm plant={plant} onClose={() => setEditing(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  beside: { flexDirection: 'row', gap: 48, alignItems: 'flex-start' },
  picture: { width: '36%', maxWidth: 380 },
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

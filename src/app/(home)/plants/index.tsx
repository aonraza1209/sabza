import { useSelector } from '@legendapp/state/react';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ImportLog } from '@/lib/care/ImportLog';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { PlantRow } from '@/lib/data/rows';
import { ImportPlants } from '@/lib/plants/ImportPlants';
import { PlantForm } from '@/lib/plants/PlantForm';
import { PlantPhoto } from '@/lib/plants/PlantPhoto';
import { soilCheck } from '@/lib/plants/words';
import { FeedingPlans } from '@/lib/schedule/FeedingPlans';
import { breakpoint, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Page } from '@/ui/Page';
import { Heading, Text } from '@/ui/Text';

const CARD_WIDTH = 230;
const RAIL_WIDTH = 216;

export default function Plants() {
  const c = useTheme();
  const store = useHousehold();
  const { width } = useWindowDimensions();
  const plants = useSelector(() => store.plants());
  const care = useSelector(() => store.care());
  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState(false);
  const [adding, setAdding] = useState(false);

  const anyArchived = plants.some((p) => p.archived_at);
  const inArchive = archived && anyArchived;
  const wanted = search.trim().toLowerCase();
  const shown = plants.filter(
    (p) =>
      !!p.archived_at === inArchive &&
      `${p.name} ${p.species ?? ''} ${p.location ?? ''}`.toLowerCase().includes(wanted),
  );
  const room = width - (width >= breakpoint.rail ? RAIL_WIDTH + 80 : space.xl);
  const columns = Math.max(2, Math.floor(room / CARD_WIDTH));

  return (
    <Page>
      <View style={styles.head}>
        <Heading>Plants</Heading>
        <Button icon="plus" label="Add plant" onPress={() => setAdding(true)} />
      </View>
      {plants.length > 0 && (
        <Field
          label="Search name, type or place"
          autoComplete="off"
          inputMode="search"
          value={search}
          onChangeText={setSearch}
        />
      )}
      {anyArchived && (
        <View style={{ alignItems: 'flex-start' }}>
          <Button
            kind="standard"
            label={inArchive ? 'Show current plants' : 'Show archived plants'}
            onPress={() => setArchived(!inArchive)}
          />
        </View>
      )}
      {shown.length > 0 ? (
        <View role="list" style={styles.grid}>
          {shown.map((plant) => (
            <View
              key={plant.id}
              role="listitem"
              style={[styles.cell, { width: `${100 / columns}%` }]}
            >
              <Card
                plant={plant}
                check={plant.archived_at ? null : soilCheck(care, plant.id, store.today())}
              />
            </View>
          ))}
        </View>
      ) : (
        <View style={[styles.empty, { backgroundColor: c.surface }]}>
          <Heading level={2}>
            {wanted ? 'No plant matches that search' : 'No plants here yet'}
          </Heading>
          <Text style={{ color: c.muted, textAlign: 'center' }}>
            {wanted
              ? 'Try a shorter word.'
              : 'Add your first plant to start its care schedule, or import a Sabza plants file.'}
          </Text>
        </View>
      )}
      {!wanted && !inArchive && (
        <View style={[styles.imports, !plants.length && { justifyContent: 'center' }]}>
          {plants.length > 0 && <FeedingPlans />}
          <ImportPlants />
          {plants.length > 0 && <ImportLog />}
        </View>
      )}
      {adding && (
        <PlantForm
          onClose={() => setAdding(false)}
          onAdded={(id) => router.push(`/plants/${id}`)}
          onUndoAdd={() => router.replace('/plants')}
        />
      )}
    </Page>
  );
}

function Card({
  plant,
  check,
}: {
  plant: PlantRow;
  check: { text: string; late: boolean } | null;
}) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Link href={`/plants/${plant.id}`} asChild>
      <Pressable
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={StyleSheet.flatten([
          { borderRadius: radius.lg, gap: 2 },
          focused && {
            outlineColor: c.primary,
            outlineStyle: 'solid' as const,
            outlineWidth: 3,
            outlineOffset: 2,
          },
        ])}
      >
        <View style={{ marginBottom: space.sm }}>
          <PlantPhoto plant={plant} alt="" ratio={4 / 5} corners={radius.lg} />
        </View>
        <Text strong>{plant.name}</Text>
        {!!plant.species && <Text style={[styles.line, { color: c.muted }]}>{plant.species}</Text>}
        <Text
          strong={check?.late}
          style={[styles.line, { color: check?.late ? c.danger : c.muted }]}
        >
          {plant.archived_at ? 'Archived' : check?.text}
        </Text>
      </Pressable>
    </Link>
  );
}

const GAP = space.md;
const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -GAP / 2, rowGap: space.lg },
  cell: { paddingHorizontal: GAP / 2 },
  imports: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  line: { fontSize: 15, lineHeight: 21 },
  empty: { borderRadius: radius.lg, padding: space.lg, gap: space.sm, alignItems: 'center' },
});

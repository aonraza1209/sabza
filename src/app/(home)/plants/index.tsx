import { useSelector } from '@legendapp/state/react';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ImportLog } from '@/lib/care/ImportLog';
import { useHousehold, useUserId } from '@/lib/data/HouseholdProvider';
import type { PlantRow } from '@/lib/data/rows';
import { AddFromPhoto } from '@/lib/plants/AddFromPhoto';
import { ImportPlants } from '@/lib/plants/ImportPlants';
import { PlantForm } from '@/lib/plants/PlantForm';
import { PhotoGrid, PhotoTile, tileLine } from '@/lib/plants/PhotoTile';
import { PlantPhoto } from '@/lib/plants/PlantPhoto';
import { soilCheck } from '@/lib/plants/words';
import { FeedingPlans } from '@/lib/schedule/FeedingPlans';
import { photosAcross, sideOf } from '@/theme/layout';
import { breakpoint, radius, space, type } from '@/theme/tokens';
import { useMotion } from '@/theme/useMotion';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Hero } from '@/ui/Hero';
import { Icon } from '@/ui/Icon';
import { Page } from '@/ui/Page';
import { Heading, Text } from '@/ui/Text';

const CARD_WIDTH = 210;
/** Always the small photos, however few plants there are. */
const SMALL_PHOTOS = 5;
const SMALL_RATIO = 1.55;

export default function Plants() {
  const c = useTheme();
  const store = useHousehold();
  const { width } = useWindowDimensions();
  const plants = useSelector(() => store.plants());
  const care = useSelector(() => store.care());
  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState(false);
  const [adding, setAdding] = useState<'form' | 'photo' | null>(null);
  const userId = useUserId();

  const anyArchived = plants.some((p) => p.archived_at);
  const inArchive = archived && anyArchived;
  const wanted = search.trim().toLowerCase();
  const shown = plants.filter(
    (p) =>
      !!p.archived_at === inArchive &&
      `${p.name} ${p.species ?? ''} ${p.location ?? ''}`.toLowerCase().includes(wanted),
  );
  const room = width - 2 * sideOf(width);
  const columns = Math.max(2, Math.floor(room / CARD_WIDTH));
  const compact = width < breakpoint.wide && plants.length > 0;
  const find = {
    onDeep: true,
    icon: 'search',
    label: 'Search name, type or place',
    autoComplete: 'off',
    inputMode: 'search',
    value: search,
    onChangeText: setSearch,
  } as const;
  const checkOf = (plant: PlantRow) =>
    plant.archived_at ? null : soilCheck(care, plant.id, store.today());

  return (
    <Page
      header={
        <Hero
          title="Plants"
          action={
            compact ? (
              <View style={{ flex: 1.6, minWidth: 0 }}>
                <Field hideLabel placeholder="Search" {...find} />
              </View>
            ) : (
              <Button kind="lime" icon="plus" label="Add plant" onPress={() => setAdding('form')} />
            )
          }
        >
          {(side) =>
            plants.length > 0 &&
            !compact && (
              <View style={{ marginHorizontal: side, marginTop: space.md, maxWidth: 460 }}>
                <Field {...find} />
              </View>
            )
          }
        </Hero>
      }
    >
      {anyArchived && (
        <View style={{ alignItems: 'flex-start' }}>
          <Button
            kind="standard"
            label={inArchive ? 'Show current plants' : 'Show archived plants'}
            onPress={() => setArchived(!inArchive)}
          />
        </View>
      )}
      {compact && shown.length > 0 ? (
        <PhotoGrid
          plants={shown}
          across={photosAcross(width, shown.length + SMALL_PHOTOS)}
          tile={(plant) => <SmallCard plant={plant} check={checkOf(plant)} />}
          after={!wanted && !inArchive && <AddTile onPress={() => setAdding('form')} />}
        />
      ) : shown.length > 0 ? (
        <View role="list" style={styles.grid}>
          {shown.map((plant) => (
            <View
              key={plant.id}
              role="listitem"
              style={[styles.cell, { width: `${100 / columns}%` }]}
            >
              <Card plant={plant} check={checkOf(plant)} />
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
      {adding === 'form' && (
        <PlantForm
          onClose={() => setAdding(null)}
          onUsePhoto={() => setAdding('photo')}
          onAdded={(id) => router.push(`/plants/${id}`)}
          onUndoAdd={() => router.replace('/plants')}
        />
      )}
      {adding === 'photo' && (
        <AddFromPhoto
          userId={userId}
          onClose={() => setAdding(null)}
          onAdded={(id) => router.push(`/plants/${id}`)}
          onUndoAdd={() => router.replace('/plants')}
        />
      )}
    </Page>
  );
}

/** On phones: a small photo, the name and the next soil check, so every plant fits one screen. */
function SmallCard({
  plant,
  check,
}: {
  plant: PlantRow;
  check: { text: string; late: boolean } | null;
}) {
  const c = useTheme();
  const poorly = !plant.archived_at && (plant.condition === 'fair' || plant.condition === 'poor');
  return (
    <Link href={`/plants/${plant.id}`} asChild>
      <PhotoTile
        plant={plant}
        ratio={SMALL_RATIO}
        mark={poorly ? { icon: 'warn', word: plant.condition === 'fair' ? 'Fair' : 'Poor' } : null}
      >
        <Text strong={check?.late} style={[tileLine, { color: check?.late ? c.danger : c.muted }]}>
          {plant.archived_at ? 'Archived' : check?.text}
        </Text>
      </PhotoTile>
    </Link>
  );
}

function AddTile({ onPress }: { onPress: () => void }) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      role="button"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.add,
        { borderColor: c.field },
        focused && {
          outlineColor: c.primary,
          outlineStyle: 'solid',
          outlineWidth: 3,
          outlineOffset: 2,
        },
      ]}
    >
      <Icon name="plus" color={c.primary} />
      <Text strong style={[tileLine, { color: c.primary }]}>
        Add plant
      </Text>
    </Pressable>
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
  const { lift } = useMotion();
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  return (
    <Link href={`/plants/${plant.id}`} asChild>
      <Pressable
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={StyleSheet.flatten([
          { borderRadius: radius.lg, gap: 2 },
          lift(hovered),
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
  add: {
    aspectRatio: SMALL_RATIO,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -GAP / 2, rowGap: space.lg },
  cell: { paddingHorizontal: GAP / 2 },
  imports: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  line: { fontSize: type.small, lineHeight: 20 },
  empty: { borderRadius: radius.lg, padding: space.lg, gap: space.sm, alignItems: 'center' },
});

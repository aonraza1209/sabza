// Today: what needs care now, and the days ahead.
import { todaysCare, type CareItem } from '@core';
import { useSelector } from '@legendapp/state/react';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogOut } from '@/lib/auth/LogOut';
import { LogCareForm } from '@/lib/care/LogCareForm';
import { LongerCheck } from '@/lib/care/LongerCheck';
import { PlantLink } from '@/lib/care/PlantLink';
import { Shelf } from '@/lib/care/Shelf';
import { TaskRow } from '@/lib/care/TaskRow';
import { Timeline } from '@/lib/care/Timeline';
import { dueWords, formatToday, plural, TASK_NAMES } from '@/lib/care/words';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { PlantRow } from '@/lib/data/rows';
import { useOnline } from '@/lib/data/useOnline';
import { useToday } from '@/lib/data/useToday';
import { PlantPhoto } from '@/lib/plants/PlantPhoto';
import { brand, breakpoint, radius, space, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { Notice } from '@/ui/Notice';
import { Page } from '@/ui/Page';
import { Heading, Text } from '@/ui/Text';

type Shown = 'all' | 'water' | 'other';
/** How long the first load may take before the screen says something is wrong. */
const SLOW_MS = 10_000;

export default function Today() {
  const store = useHousehold();
  const today = useToday();
  const online = useOnline();
  const { width } = useWindowDimensions();
  const waiting = useSelector(() => store.waiting());
  const plants = useSelector(() => store.plants().filter((p) => !p.archived_at));
  const care = useSelector(() => store.care());
  const [logging, setLogging] = useState(false);
  const [shown, setShown] = useState<Shown>('all');

  if (waiting) return <FirstLoad online={online} retry={() => void store.refresh()} />;

  const byId = new Map(plants.map((p) => [p.id, p]));
  const { water, other, soon, checks, late } = todaysCare(care, plants.map((p) => p.id)); // prettier-ignore
  const both = water.length > 0 && other.length > 0;
  const section = (key: Shown) => !both || shown === 'all' || shown === key;
  const plans = care.filter((i) => i.kind === 'plan');
  const watch = plants.filter((p) => p.condition === 'fair' || p.condition === 'poor');
  const next = soon[0];

  const title = !plants.length
    ? 'Add your plants to start'
    : water.length
      ? `Check the soil of ${plural(water.length, 'plant')} today`
      : other.length
        ? `${plural(other.length, 'job')} to do today`
        : 'All your plants are looked after today';
  const intro = [
    formatToday(today),
    ...(both ? [`plus ${plural(other.length, 'other job')}`] : []),
    ...(late ? [`${late} late`] : []),
  ].join(', ');

  const list = (heading: string, items: readonly CareItem[]) =>
    items.length > 0 && (
      <View>
        <Heading level={2} style={{ marginBottom: space.sm }}>
          {heading}
        </Heading>
        <View role="list">
          {items.map((item) => {
            const plant = byId.get(item.plantId);
            return (
              plant && (
                <TaskRow
                  key={item.kind === 'job' ? item.jobId : item.planId}
                  item={item}
                  plant={plant}
                  today={today}
                />
              )
            );
          })}
        </View>
        {items.map((item) => {
          const plant = byId.get(item.plantId);
          return (
            plant &&
            item.kind === 'plan' && (
              <LongerCheck key={item.planId} item={item} plant={plant} today={today} />
            )
          );
        })}
      </View>
    );

  return (
    <Page
      header={
        <Header
          title={title}
          intro={intro}
          action={
            plants.length ? (
              <Button kind="lime" icon="plus" label="Log care" onPress={() => setLogging(true)} />
            ) : (
              <Button kind="lime" link label="Add your plants" onPress={() => router.navigate('/plants')} /> // prettier-ignore
            )
          }
        >
          {(side) => <Shelf checks={checks} plants={byId} today={today} side={side} />}
        </Header>
      }
    >
      {!online && (
        <Notice>You’re offline. What you log is kept on this device and sent later.</Notice>
      )}
      {plants.length > 0 && (
        <View style={width >= breakpoint.twoColumn ? styles.two : { gap: space.xl }}>
          <View style={[{ gap: space.lg }, width >= breakpoint.twoColumn && styles.main]}>
            {!water.length && !other.length && (
              <NothingDue
                next={
                  next &&
                  `Next is ${byId.get(next.plantId)?.name}: ${next.taskType === 'water' ? 'soil check' : TASK_NAMES[next.taskType].toLowerCase()} ${dueWords(next, today).toLowerCase()}.`
                }
              />
            )}
            {both && (
              <Choice<Shown>
                label="Show"
                options={[
                  ['all', 'Everything'],
                  ['water', 'Watering'],
                  ['other', 'Other jobs'],
                ]}
                value={shown}
                onChange={setShown}
              />
            )}
            {section('water') && list(`Watering (${water.length})`, water)}
            {section('other') && list(`Other jobs (${other.length})`, other)}
          </View>
          <View style={[{ gap: space.xl }, width >= breakpoint.twoColumn && styles.side]}>
            <View style={{ gap: space.sm }}>
              <Heading level={2}>
                Next {width <= breakpoint.phone ? PHONE_DAYS : WIDE_DAYS} days
              </Heading>
              <Timeline
                plants={plants}
                items={plans}
                today={today}
                days={width <= breakpoint.phone ? PHONE_DAYS : WIDE_DAYS}
              />
            </View>
            {watch.length > 0 && <Watch plants={watch} />}
          </View>
        </View>
      )}
      <LogOut />
      {logging && <LogCareForm onClose={() => setLogging(false)} />}
    </Page>
  );
}

const PHONE_DAYS = 7;
const WIDE_DAYS = 14;

function Header({
  title,
  intro,
  action,
  children,
}: {
  title: string;
  intro?: string;
  action?: React.ReactNode;
  children?: (side: number) => React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= breakpoint.rail;
  const side = wide ? 40 : space.md;
  return (
    <View style={{ backgroundColor: brand.deep, paddingTop: insets.top + (wide ? space.xl : 18) }}>
      <View style={[styles.head, { paddingHorizontal: side }]}>
        <View style={{ flex: 1, minWidth: 0, gap: space.xs }}>
          <Heading
            style={[
              { color: brand.onDeep },
              width >= breakpoint.twoColumn && { fontSize: type.titleWide, lineHeight: 50 },
            ]}
          >
            {title}
          </Heading>
          {intro && <Text style={{ color: brand.onDeepMuted }}>{intro}</Text>}
        </View>
        {action}
      </View>
      {children ? children(side) : <View style={{ height: space.lg }} />}
    </View>
  );
}

/** A device that has nothing yet. Fetching goes on by itself; the button only hurries it. */
function FirstLoad({ online, retry }: { online: boolean; retry: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (slow) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [slow]);
  const failed = slow || !online;
  return (
    <Page header={<Header title={failed ? 'Your plants couldn’t load' : 'Loading your plants…'} />}>
      {failed && (
        <View style={{ gap: space.md, alignItems: 'flex-start' }}>
          <Text role="alert">
            {online
              ? 'This is taking longer than it should. Try again in a moment.'
              : 'You’re offline. Your plants will appear when you’re connected.'}
          </Text>
          <Button
            label="Try again"
            onPress={() => {
              setSlow(false);
              retry();
            }}
          />
        </View>
      )}
      <LogOut />
    </Page>
  );
}

function NothingDue({ next }: { next: string | undefined }) {
  const c = useTheme();
  return (
    <View style={[styles.nothing, { backgroundColor: c.surface }]}>
      <Heading level={2}>Nothing due</Heading>
      <Text style={{ color: c.muted, textAlign: 'center' }}>
        {next ?? 'Nothing is planned for the next week.'}
      </Text>
    </View>
  );
}

function Watch({ plants }: { plants: readonly PlantRow[] }) {
  const c = useTheme();
  return (
    <View>
      <Heading level={2} style={{ marginBottom: space.sm }}>
        Keep an eye on
      </Heading>
      {plants.map((plant) => (
        <View key={plant.id} style={[styles.watch, { borderColor: c.line }]}>
          <View style={{ width: 56 }}>
            <PlantPhoto plant={plant} alt="" ratio={1} corners={14} leaf={26} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <PlantLink id={plant.id} name={plant.name} />
            <Text style={{ color: c.muted, fontSize: 15, lineHeight: 21 }}>
              {plant.condition === 'poor' ? 'Poor' : 'Fair'} condition
              {plant.notes ? `. ${plant.notes}` : ''}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  two: { flexDirection: 'row', gap: 48, alignItems: 'flex-start' },
  main: { flex: 1.25, minWidth: 0 },
  side: { flex: 1, minWidth: 0 },
  nothing: { borderRadius: radius.lg, padding: space.lg, gap: space.sm, alignItems: 'center' },
  watch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
});

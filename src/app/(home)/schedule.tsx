// The days ahead for every plant, then all other care at its next date.
import type { PlanItem } from '@core';
import { useSelector } from '@legendapp/state/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Timeline } from '@/lib/care/Timeline';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { useToday } from '@/lib/data/useToday';
import { OtherCare } from '@/lib/schedule/OtherCare';
import { breakpoint, space } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Hero } from '@/ui/Hero';
import { Page } from '@/ui/Page';
import { Segments } from '@/ui/Segments';
import { Heading, Text } from '@/ui/Text';

const PHONE_DAYS = 7;
const WIDE_DAYS = 21;

export default function Schedule() {
  const store = useHousehold();
  const today = useToday();
  const { width } = useWindowDimensions();
  const waiting = useSelector(() => store.waiting());
  const plants = useSelector(() => store.plants().filter((p) => !p.archived_at));
  const care = useSelector(() => store.care());
  const [part, setPart] = useState<'days' | 'other'>('days');
  const wide = width >= breakpoint.wide;
  const days = wide ? WIDE_DAYS : PHONE_DAYS;

  if (waiting) return <Page header={<Hero title="Loading your plants…" />} />;
  if (!plants.length)
    return (
      <Page
        header={
          <Hero
            title={`Next ${days} days`}
            action={
              <Button kind="lime" link label="Add your plants" onPress={() => router.navigate('/plants')} /> // prettier-ignore
            }
          />
        }
      >
        <Text>Add a plant to see its care in the days ahead.</Text>
      </Page>
    );

  const plans = care.filter((i): i is PlanItem => i.kind === 'plan');
  const timeline = <Timeline plants={plants} items={plans} today={today} days={days} />;
  const other = <OtherCare plants={plants} care={care} today={today} />;
  if (wide)
    return (
      <Page header={<Hero title={`Next ${days} days`} />}>
        {timeline}
        <View style={{ gap: space.sm, marginTop: space.lg }}>
          <Heading level={2}>Other care</Heading>
          {other}
        </View>
      </Page>
    );
  return (
    <Page header={<Hero title={part === 'days' ? `Next ${days} days` : 'Other care'} />}>
      <Segments
        label="Show"
        options={[
          ['days', 'Days ahead'],
          ['other', 'Other care'],
        ]}
        value={part}
        onChange={setPart}
      />
      {part === 'days' ? timeline : other}
    </Page>
  );
}

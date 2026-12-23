// The days ahead for every plant. Care further off joins in BUILD.md 7e.
import type { PlanItem } from '@core';
import { useSelector } from '@legendapp/state/react';
import { router } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { Timeline } from '@/lib/care/Timeline';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { useToday } from '@/lib/data/useToday';
import { breakpoint } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Hero } from '@/ui/Hero';
import { Page } from '@/ui/Page';
import { Text } from '@/ui/Text';

const PHONE_DAYS = 7;
const WIDE_DAYS = 21;

export default function Schedule() {
  const store = useHousehold();
  const today = useToday();
  const { width } = useWindowDimensions();
  const waiting = useSelector(() => store.waiting());
  const plants = useSelector(() => store.plants().filter((p) => !p.archived_at));
  const plans = useSelector(() => store.care().filter((i): i is PlanItem => i.kind === 'plan'));
  const days = width < breakpoint.wide ? PHONE_DAYS : WIDE_DAYS;

  if (waiting) return <Page header={<Hero title="Loading your plants…" />} />;
  return (
    <Page
      header={
        <Hero
          title={`Next ${days} days`}
          action={
            !plants.length &&
              <Button kind="lime" link label="Add your plants" onPress={() => router.navigate('/plants')} /> // prettier-ignore
          }
        />
      }
    >
      {plants.length ? (
        <Timeline plants={plants} items={plans} today={today} days={days} />
      ) : (
        <Text>Add a plant to see its care in the days ahead.</Text>
      )}
    </Page>
  );
}

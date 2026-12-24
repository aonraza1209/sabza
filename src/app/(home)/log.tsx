// All care that was logged, for every plant or one of them.
import { useSelector } from '@legendapp/state/react';
import { useState } from 'react';
import { View } from 'react-native';
import { CareLog } from '@/lib/care/CareLog';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { useToday } from '@/lib/data/useToday';
import { breakpoint } from '@/theme/tokens';
import { Hero } from '@/ui/Hero';
import { Page } from '@/ui/Page';
import { Select } from '@/ui/Select';

export default function Log() {
  const store = useHousehold();
  const today = useToday();
  const [plantId, setPlantId] = useState('');
  const waiting = useSelector(() => store.waiting());
  // Archived plants too: their history is kept.
  const plants = useSelector(() => store.plants());

  if (waiting) return <Page header={<Hero title="Loading your plants…" />} />;
  return (
    <Page header={<Hero title="Care log" />}>
      {plants.length > 1 && (
        <View style={{ width: '100%', maxWidth: breakpoint.phone / 2 }}>
          <Select
            label="Show"
            options={[
              ['', 'All plants'],
              ...plants.map(
                (p) => [p.id, p.archived_at ? `${p.name} (archived)` : p.name] as const,
              ),
            ]}
            value={plantId}
            onChange={setPlantId}
          />
        </View>
      )}
      <CareLog key={plantId} plantId={plantId || undefined} today={today} />
    </Page>
  );
}

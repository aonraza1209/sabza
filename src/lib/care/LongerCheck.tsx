// After several "still wet" checks in a row: offers a longer interval. It never applies itself.
import { suggestLongerInterval, type PlanItem } from '@core';
import { useSelector } from '@legendapp/state/react';
import { useState } from 'react';
import { View } from 'react-native';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { PlantRow } from '@/lib/data/rows';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { useSay } from '@/ui/Messages';
import { Text } from '@/ui/Text';

export function LongerCheck({
  item,
  plant,
  today,
}: {
  item: PlanItem;
  plant: PlantRow;
  today: string;
}) {
  const c = useTheme();
  const store = useHousehold();
  const say = useSay();
  const [used, setUsed] = useState(false);
  const row = useSelector(() => store.plansOf(plant.id).find((p) => p.id === item.planId));
  const longer =
    row &&
    suggestLongerInterval(
      { id: row.id, taskType: row.task_type, summerDays: row.summer_days, winterDays: row.winter_days, startOn: row.start_on, activeMonths: [] }, // prettier-ignore
      item.next,
      today,
    );
  if (!row || !longer || used) return null;
  const field = longer.season === 'summer' ? 'summer_days' : 'winter_days';
  const before = row[field];
  const use = () => {
    store.updatePlan(row.id, { [field]: longer.days });
    setUsed(true);
    say(`${plant.name}: soil check every ${longer.days} days`, () => {
      store.updatePlan(row.id, { [field]: before });
      setUsed(false);
    });
  };
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderRadius: radius.md,
        padding: space.md,
        gap: space.sm,
        marginBottom: space.md,
        alignItems: 'flex-start',
      }}
    >
      <Text>
        <Text strong>
          {plant.name} has been too wet {item.next.wetStreak} times in a row.
        </Text>{' '}
        Check it every {longer.days} days instead of {before}?
      </Text>
      <Button kind="standard" label={`Use ${longer.days} days`} about={plant.name} onPress={use} />
    </View>
  );
}

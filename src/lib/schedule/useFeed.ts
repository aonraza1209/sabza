import type { CareItem } from '@core';
import { useSelector } from '@legendapp/state/react';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { PlantRow } from '@/lib/data/rows';
import { feedOf, feedWords } from './words';

/** What to mix and how much to give, when the task is feeding. Empty for anything else. */
export function useFeed(item: CareItem, plant: PlantRow): string {
  const store = useHousehold();
  return useSelector(() => {
    if (item.kind !== 'plan' || item.taskType !== 'fertilise') return '';
    const row = store.plansOf(plant.id).find((p) => p.id === item.planId);
    return row ? feedWords(feedOf(row, store.fertilisers()), plant) : '';
  });
}

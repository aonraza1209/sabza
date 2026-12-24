// Turns an approved draft into what the household store adds.
import { addDays, lightNeedsFor, type Draft } from '@core';
import type { HouseholdStore, PlanChanges } from '@/lib/data/household';

type AddPlant = Parameters<HouseholdStore['addPlant']>;

export function plantFromDraft(
  { plant, water, repotDays, feed, prune, needs }: Draft,
  fertiliserId: string | null,
  today: string,
): AddPlant {
  const usual = lightNeedsFor(plant.species);
  // The usual needs aren't stored, so a plant follows its type until someone changes them.
  const own = needs && JSON.stringify(needs) !== JSON.stringify(usual) ? needs : null;
  const every = (days: number, activeMonths?: number[]) => ({
    summerDays: days,
    winterDays: days,
    startOn: addDays(today, days),
    activeMonths,
  });
  const changes: PlanChanges = {
    repot: every(repotDays),
    prune: prune && every(prune.days, prune.months),
    fertilise: feed && {
      ...every(feed.days, feed.months),
      feeding: {
        feed_strength: feed.strength,
        feed_tip: feed.tip,
        ...(fertiliserId ? { fertiliser_id: fertiliserId } : {}),
      },
    },
  };
  return [
    {
      ...plant,
      ...(own
        ? {
            light_best: own.best,
            light_lowest: own.lowest,
            light_strongest: own.strongest,
            light_tip: own.tip,
          }
        : {}),
    },
    water,
    changes,
  ];
}

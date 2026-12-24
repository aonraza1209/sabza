// What the Today screen shows: care due now, care coming up, and the days ahead.
import { intoActiveMonth, intervalFor, TASK_TYPES, type CarePlan } from './care';
import { addDays, type IsoDate } from './dates';
import type { CareItem } from './household';

export type PlanItem = Extract<CareItem, { kind: 'plan' }>;
export type JobItem = Extract<CareItem, { kind: 'job' }>;

export const isDue = (item: CareItem) =>
  item.kind === 'job' || item.status === 'today' || item.status === 'overdue';

/** Splits the care list for today. `plantOrder` settles ties between tasks due on the same day. */
export function todaysCare(items: readonly CareItem[], plantOrder: readonly string[]) {
  const place = new Map(plantOrder.map((id, i) => [id, i]));
  // Jobs have no date: they come after everything that has one.
  const due = (i: CareItem) => (i.kind === 'plan' ? i.next.dueOn : '9999');
  const sorted = [...items].sort(
    (a, b) =>
      due(a).localeCompare(due(b)) || (place.get(a.plantId) ?? 0) - (place.get(b.plantId) ?? 0),
  );
  const isWater = (i: CareItem) => i.kind === 'plan' && i.taskType === 'water';
  const plans = sorted.filter((i): i is PlanItem => i.kind === 'plan');
  return {
    water: plans.filter((i) => isWater(i) && isDue(i)),
    other: sorted.filter((i) => !isWater(i) && isDue(i)),
    soon: plans.filter((i) => i.status === 'soon'),
    /** One per plant, driest first. */
    checks: plans.filter(isWater),
    late: plans.filter((i) => i.status === 'overdue').length,
  };
}

export interface CareGroup {
  /** Any one of the group: they share the task, its name and the date. */
  item: PlanItem;
  plantIds: string[];
}

/** Every task except watering at its next date, soonest first. Plants with the same one share a group. */
export function otherCare(items: readonly CareItem[], plantOrder: readonly string[]): CareGroup[] {
  const place = new Map(plantOrder.map((id, i) => [id, i]));
  const groups = new Map<string, CareGroup>();
  for (const item of items) {
    if (item.kind !== 'plan' || item.taskType === 'water') continue;
    const key = [item.next.dueOn, TASK_TYPES.indexOf(item.taskType), item.label ?? ''].join(' ');
    const group = groups.get(key) ?? { item, plantIds: [] };
    // Two tasks of someone's own can share a name on one plant.
    if (!group.plantIds.includes(item.plantId)) group.plantIds.push(item.plantId);
    groups.set(key, group);
  }
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, { item, plantIds }]) => ({
      item,
      plantIds: plantIds.sort((a, b) => (place.get(a) ?? 0) - (place.get(b) ?? 0)),
    }));
}

export interface ComingCare {
  on: IsoDate;
  /** Worked out from an earlier estimate, or from a plan with nothing logged yet. */
  estimate: boolean;
}

/** When a task falls due over the next days, if each one is done on time. Late care counts as today. */
export function comingCare(
  plan: CarePlan,
  next: Pick<PlanItem['next'], 'dueOn' | 'lastDoneOn' | 'wetStreak'>,
  today: IsoDate,
  days: number,
): ComingCare[] {
  const end = addDays(today, days);
  const coming: ComingCare[] = [];
  let on = next.dueOn < today ? today : next.dueOn;
  let estimate = next.lastDoneOn === null && next.wetStreak === 0;
  while (on < end) {
    coming.push({ on, estimate });
    on = intoActiveMonth(addDays(on, intervalFor(plan, on)), plan.activeMonths);
    estimate = true;
  }
  return coming;
}

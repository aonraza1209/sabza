// Turns the household's rows into the list of care that is due. No storage or network here.
import { dueStatus, nextCare, type CareEvent, type CarePlan, type DueStatus } from './care';
import type { NextCare, TaskType } from './care';
import { addDays, type IsoDate } from './dates';
import {
  DEFAULT_FEEDING_DAYS,
  DEFAULT_FEEDING_MONTHS,
  DEFAULT_STRENGTH,
  feedingPlanFor,
  type FeedingPlan,
} from './feeding';

export interface PlantInput {
  id: string;
  repottedOn: IsoDate | null;
  archived: boolean;
}
export interface PlanInput extends CarePlan {
  plantId: string;
  /** The name of a custom task. */
  label?: string | null;
}
export interface JobInput {
  id: string;
  plantId: string;
  label: string;
}
export interface EventInput extends Omit<CareEvent, 'taskType'> {
  plantId: string;
  jobId: string | null;
  taskType: TaskType | 'job';
}

export type CareItem =
  | { kind: 'plan'; plantId: string; planId: string; taskType: TaskType; label: string | null; next: NextCare; status: DueStatus } // prettier-ignore
  | { kind: 'job'; plantId: string; jobId: string; label: string };

export interface Household {
  plants: readonly PlantInput[];
  plans: readonly PlanInput[];
  jobs: readonly JobInput[];
  events: readonly EventInput[];
}

/** Every open job and planned task, soonest first. Archived plants are left out. */
export function careItems(household: Household, today: IsoDate): CareItem[] {
  const current = new Map(household.plants.filter((p) => !p.archived).map((p) => [p.id, p]));
  const log = new Map<string, EventInput[]>();
  const finishedJobs = new Set<string>();
  for (const e of household.events) {
    log.set(e.plantId, [...(log.get(e.plantId) ?? []), e]);
    if (e.jobId) finishedJobs.add(e.jobId);
  }

  const planned = household.plans.flatMap((plan) => {
    const plant = current.get(plan.plantId);
    if (!plant) return [];
    const events = (log.get(plant.id) ?? []).filter((e) => e.taskType !== 'job') as CareEvent[];
    const next = nextCare(plan, events, plant.repottedOn);
    // A plant with no watering logged is "check today", not days late.
    const status =
      plan.taskType === 'water' && next.lastDoneOn === null && next.wetStreak === 0
        ? dueStatus(next.dueOn < today ? today : next.dueOn, today)
        : dueStatus(next.dueOn, today);
    return [
      {
        kind: 'plan' as const,
        plantId: plant.id,
        planId: plan.id,
        taskType: plan.taskType,
        label: plan.label ?? null,
        next,
        status,
      },
    ];
  });
  planned.sort((a, b) => a.next.dueOn.localeCompare(b.next.dueOn));

  const jobs = household.jobs
    .filter((j) => current.has(j.plantId) && !finishedJobs.has(j.id))
    .map((j) => ({ kind: 'job' as const, plantId: j.plantId, jobId: j.id, label: j.label }));
  return [...planned, ...jobs];
}

const CAUTIOUS_FEEDING: FeedingPlan = {
  strength: DEFAULT_STRENGTH,
  days: DEFAULT_FEEDING_DAYS,
  months: DEFAULT_FEEDING_MONTHS,
  tip: '',
};

/** The care schedule a new plant starts with. The person can change every number. */
export function defaultPlans(
  today: IsoDate,
  water: { summerDays: number; winterDays: number } = { summerDays: 7, winterDays: 10 },
  species = '',
) {
  const feeding = feedingPlanFor(species) ?? CAUTIOUS_FEEDING;
  const every = (taskType: TaskType, days: number, activeMonths: number[] = []) => ({
    taskType,
    summerDays: days,
    winterDays: days,
    startOn: addDays(today, days),
    activeMonths,
  });
  return [
    { taskType: 'water' as TaskType, ...water, startOn: today, activeMonths: [] as number[] },
    { ...every('fertilise', feeding.days, [...feeding.months]), feeding },
    every('clean', 30),
    every('pest_check', 14),
    every('prune', 30),
    every('repot', 365),
  ];
}

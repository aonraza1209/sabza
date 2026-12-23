// The care rules from docs/RULES.md. Due dates are always calculated from the log, never stored.
import { addDays, daysBetween, monthOf, type IsoDate } from './dates';

export const RECHECK_DAYS = 2;
export const REPOT_FEED_PAUSE_DAYS = 42;
export const WET_STREAK_LIMIT = 3;
export const LONGER_BY_DAYS = 3;
export const SUMMER_MONTHS: readonly number[] = [5, 6, 7, 8, 9, 10];

export const TASK_TYPES = [
  'water',
  'fertilise',
  'repot',
  'clean',
  'prune',
  'pest_check',
  'custom',
] as const;
export type TaskType = (typeof TASK_TYPES)[number];
export type Outcome = 'done' | 'still_wet' | 'skipped';
export type Season = 'summer' | 'winter';

export interface CarePlan {
  id: string;
  taskType: TaskType;
  summerDays: number;
  winterDays: number;
  /** First due date, used until something is logged. */
  startOn: IsoDate;
  /** Months (1-12) when the task may fall due. Empty means all year. */
  activeMonths: readonly number[];
  /** A shorter interval for a limited time, e.g. weekly pest checks for a month. */
  boost?: { days: number; until: IsoDate } | undefined;
}

export interface CareEvent {
  /** Null for one-off jobs. */
  carePlanId: string | null;
  taskType: TaskType;
  outcome: Outcome;
  doneOn: IsoDate;
  /** Breaks ties between entries on the same day. */
  createdAt: string;
}

export interface NextCare {
  dueOn: IsoDate;
  lastDoneOn: IsoDate | null;
  /** "Still wet" checks in a row, newest first. */
  wetStreak: number;
}

export function seasonOf(date: IsoDate): Season {
  return SUMMER_MONTHS.includes(monthOf(date)) ? 'summer' : 'winter';
}

export function intervalFor(plan: CarePlan, on: IsoDate): number {
  if (plan.boost && on < plan.boost.until) return plan.boost.days;
  return seasonOf(on) === 'summer' ? plan.summerDays : plan.winterDays;
}

function newestFirst(events: readonly CareEvent[]): CareEvent[] {
  return [...events].sort(
    (a, b) => b.doneOn.localeCompare(a.doneOn) || b.createdAt.localeCompare(a.createdAt),
  );
}

/** Move a date to the first day of the next active month, if its own month isn't active. */
export function intoActiveMonth(date: IsoDate, months: readonly number[]): IsoDate {
  if (months.length === 0 || months.includes(monthOf(date))) return date;
  let year = Number(date.slice(0, 4));
  let month = monthOf(date);
  for (let i = 0; i < 12; i++) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    if (months.includes(month)) return `${year}-${String(month).padStart(2, '0')}-01`;
  }
  return date;
}

/** `events` is one plant's whole log, in any order. */
export function nextCare(
  plan: CarePlan,
  events: readonly CareEvent[],
  lastRepottedOn: IsoDate | null = null,
): NextCare {
  const log = newestFirst(events);
  const mine = log.filter((e) => e.carePlanId === plan.id);
  const newest = mine[0];
  // A skipped task moves on to its next date, but doesn't count as care.
  const lastHandled = mine.find((e) => e.outcome !== 'still_wet');
  const lastDone = mine.find((e) => e.outcome === 'done');

  let dueOn = lastHandled
    ? addDays(lastHandled.doneOn, intervalFor(plan, lastHandled.doneOn))
    : plan.startOn;

  if (plan.taskType === 'water' && newest?.outcome === 'still_wet')
    dueOn = addDays(newest.doneOn, RECHECK_DAYS);

  if (plan.taskType === 'fertilise') {
    const logged = log.find((e) => e.taskType === 'repot' && e.outcome === 'done')?.doneOn ?? null;
    const repotted = [logged, lastRepottedOn]
      .filter((d) => d !== null)
      .sort()
      .at(-1);
    if (repotted) {
      const resume = addDays(repotted, REPOT_FEED_PAUSE_DAYS);
      if (dueOn < resume) dueOn = resume;
    }
  }
  dueOn = intoActiveMonth(dueOn, plan.activeMonths);

  const firstDry = mine.findIndex((e) => e.outcome !== 'still_wet');
  return {
    dueOn,
    lastDoneOn: lastDone?.doneOn ?? null,
    wetStreak: firstDry === -1 ? mine.length : firstDry,
  };
}

export type DueStatus = 'overdue' | 'today' | 'soon' | 'later';

export function dueStatus(dueOn: IsoDate, today: IsoDate, soonDays = 7): DueStatus {
  const days = daysBetween(today, dueOn);
  if (days < 0) return 'overdue';
  if (days === 0) return 'today';
  return days <= soonDays ? 'soon' : 'later';
}

/** After three "still wet" checks in a row, a longer interval to offer. The person decides. */
export function suggestLongerInterval(
  plan: CarePlan,
  next: Pick<NextCare, 'wetStreak'>,
  today: IsoDate,
): { season: Season; days: number } | null {
  if (plan.taskType !== 'water' || next.wetStreak < WET_STREAK_LIMIT) return null;
  const season = seasonOf(today);
  const now = season === 'summer' ? plan.summerDays : plan.winterDays;
  return { season, days: now + LONGER_BY_DAYS };
}

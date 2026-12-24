// How care is worded on Today, in the log form and in the messages.
import { daysBetween, RECHECK_DAYS, type CareItem, type IsoDate, type TaskType } from '@core';
import type { CareEventRow, PlantRow } from '@/lib/data/rows';
import { formatDay } from '@/lib/plants/words';

export const TASK_NAMES: Record<TaskType, string> = {
  water: 'Water',
  fertilise: 'Fertilise',
  clean: 'Clean leaves',
  pest_check: 'Pest check',
  prune: 'Prune',
  repot: 'Repot or refresh soil',
  custom: 'Other care',
};

const DONE_NAMES: Record<TaskType, string> = {
  water: 'Watered',
  fertilise: 'Fertilised',
  clean: 'Leaves cleaned',
  pest_check: 'Checked for pests',
  prune: 'Pruned',
  repot: 'Repotted or soil refreshed',
  custom: 'Other care',
};

/** What an entry in the log says was done. `ownName` is the person's own name for it. */
export function entryWords(
  entry: Pick<CareEventRow, 'task_type' | 'outcome'>,
  ownName: string | null,
): string {
  const task = entry.task_type === 'job' ? 'custom' : entry.task_type;
  if (entry.outcome === 'still_wet') return 'Soil still wet';
  if (entry.outcome === 'skipped') return `Skipped: ${(ownName ?? TASK_NAMES[task]).toLowerCase()}`;
  return ownName ?? DONE_NAMES[task];
}

/** A planned task's name: what the person called it, if it is their own. */
export const taskName = (task: { taskType: TaskType; label?: string | null }) =>
  task.label || TASK_NAMES[task.taskType];

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const weekday = (day: IsoDate) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );

/** 'Wed 23 Dec' */
export const formatToday = (today: IsoDate) => `${weekday(today)} ${formatDay(today, today)}`;

/** The heading above a day in the log. */
export function dayWords(day: IsoDate, today: IsoDate): string {
  const days = daysBetween(day, today);
  const near = days === 0 ? 'Today, ' : days === 1 ? 'Yesterday, ' : '';
  return `${near}${weekday(day)} ${formatDay(day, today)}`;
}

export function ago(day: IsoDate, today: IsoDate): string {
  const days = daysBetween(day, today);
  return days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

/** 'Today', '2 days late', 'In 5 days': beside a task's name. */
export function dueWords(item: Extract<CareItem, { kind: 'plan' }>, today: IsoDate): string {
  const days = daysBetween(today, item.next.dueOn);
  if (item.status === 'overdue') return `${plural(-days, 'day')} late`;
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return days <= 14 ? `In ${days} days` : formatDay(item.next.dueOn, today);
}

export const waterRule = (plant: Pick<PlantRow, 'dry_to'>) =>
  `Water only if the top ${plant.dry_to === 'half' ? 'half of the soil' : '2–3 cm'} is dry`;

/** The question under a photo on the board: the person looks before watering. */
export const dryQuestion = (plant: Pick<PlantRow, 'dry_to'>) =>
  `Top ${plant.dry_to === 'half' ? 'half' : '2–3 cm'} dry?`;

/** The message after logging one soil check for several plants. */
export const checkedWords = (plants: number, outcome: 'done' | 'still_wet') =>
  outcome === 'done'
    ? `${plural(plants, 'plant')} watered`
    : `${plural(plants, 'plant')}: check again in ${RECHECK_DAYS} days`;

/** The line under a plant's name in the list of care due. `feed` says what to mix. */
export function guidance(item: CareItem, plant: PlantRow, today: IsoDate, feed = ''): string {
  if (item.kind === 'job') return item.label;
  const last = item.next.lastDoneOn && ago(item.next.lastDoneOn, today);
  if (item.taskType === 'water')
    return `${last ? `Last watered ${last}` : 'No watering logged yet'}. ${waterRule(plant)}.`;
  const task = `${taskName(item)}${last ? `, last done ${last}` : ''}`;
  return feed ? `${task}. ${feed}` : task;
}

/** The message after logging. `nextCheck` is the plant's next soil check, worked out afterwards. */
export function loggedWords(
  name: string,
  entry: Pick<CareEventRow, 'task_type' | 'outcome'>,
  nextCheck: IsoDate | null,
  today: IsoDate,
  ownName: string | null = null,
): string {
  const task = entry.task_type === 'job' ? 'Job' : ownName || TASK_NAMES[entry.task_type];
  if (entry.outcome === 'still_wet') return `${name}: check again in ${RECHECK_DAYS} days`;
  if (entry.outcome === 'skipped') return `${name}: ${task.toLowerCase()} skipped`;
  if (entry.task_type !== 'water') return `${name}: ${task.toLowerCase()} done`;
  return `${name} watered${nextCheck && nextCheck > today ? `. Next check ${formatDay(nextCheck, today)}` : ''}`;
}

/** The message after changing or deleting an entry in the log. */
export function changedWords(
  what: 'updated' | 'deleted',
  entry: Pick<CareEventRow, 'task_type'>,
  nextCheck: IsoDate | null,
  today: IsoDate,
): string {
  if (what === 'deleted' && entry.task_type === 'job')
    return 'Entry deleted. The job is back on the list.';
  if (!nextCheck) return `Entry ${what}`;
  return `Entry ${what}. Next check ${nextCheck > today ? formatDay(nextCheck, today) : 'today'}`;
}

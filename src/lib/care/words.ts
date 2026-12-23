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

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** 'Wed 23 Dec' */
export const formatToday = (today: IsoDate) =>
  `${new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${today}T00:00:00Z`))} ${formatDay(today, today)}`;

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

/** The line under a plant's name in the list of care due. */
export function guidance(item: CareItem, plant: PlantRow, today: IsoDate): string {
  if (item.kind === 'job') return item.label;
  const last = item.next.lastDoneOn && ago(item.next.lastDoneOn, today);
  if (item.taskType === 'water')
    return `${last ? `Last watered ${last}` : 'No watering logged yet'}. ${waterRule(plant)}.`;
  return `${TASK_NAMES[item.taskType]}${last ? `, last done ${last}` : ''}`;
}

/** The message after logging. `nextCheck` is the plant's next soil check, worked out afterwards. */
export function loggedWords(
  name: string,
  entry: Pick<CareEventRow, 'task_type' | 'outcome'>,
  nextCheck: IsoDate | null,
  today: IsoDate,
): string {
  const task = entry.task_type === 'job' ? 'Job' : TASK_NAMES[entry.task_type];
  if (entry.outcome === 'still_wet') return `${name}: check again in ${RECHECK_DAYS} days`;
  if (entry.outcome === 'skipped') return `${name}: ${task.toLowerCase()} skipped`;
  if (entry.task_type !== 'water') return `${name}: ${task.toLowerCase()} done`;
  return `${name} watered${nextCheck && nextCheck > today ? `. Next check ${formatDay(nextCheck, today)}` : ''}`;
}

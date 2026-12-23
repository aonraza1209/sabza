// How dates and soil checks are worded.
import { daysBetween, type CareItem, type IsoDate } from '@core';

/** '30 Dec', or '30 Dec 2027' in another year. */
export function formatDay(day: IsoDate, today: IsoDate): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00Z`));
}

/** The plant's next soil check. "Check soil", never "water now": the person decides. */
export function soilCheck(
  care: readonly CareItem[],
  plantId: string,
  today: IsoDate,
): { text: string; late: boolean } | null {
  const item = care.find(
    (i) => i.kind === 'plan' && i.plantId === plantId && i.taskType === 'water',
  );
  if (item?.kind !== 'plan') return null;
  const days = daysBetween(today, item.next.dueOn);
  if (item.status === 'today' || days === 0) return { text: 'Check soil today', late: false };
  if (days < 0)
    return { text: `Check soil, ${-days} ${days === -1 ? 'day' : 'days'} late`, late: true };
  if (days === 1) return { text: 'Check soil tomorrow', late: false };
  return { text: `Check soil ${formatDay(item.next.dueOn, today)}`, late: false };
}

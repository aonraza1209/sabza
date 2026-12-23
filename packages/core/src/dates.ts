// Calendar dates are 'YYYY-MM-DD' strings. Maths runs in UTC so time zones and clock changes can't shift a day.
export type IsoDate = string;

const DAY_MS = 86_400_000;
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function toUtc(date: IsoDate): number {
  const ms = ISO_RE.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
  // Date.parse can roll 2027-02-30 over to March: reject anything that doesn't round-trip.
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== date)
    throw new Error(`Not a calendar date: ${date}`);
  return ms;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return new Date(toUtc(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from a to b. Negative when b is earlier. */
export function daysBetween(a: IsoDate, b: IsoDate): number {
  return Math.round((toUtc(b) - toUtc(a)) / DAY_MS);
}

/** Month number, 1-12. */
export function monthOf(date: IsoDate): number {
  toUtc(date);
  return Number(date.slice(5, 7));
}

/** Today's date in the household's time zone, e.g. 'Asia/Dubai'. */
export function todayIn(timeZone: string, now: Date = new Date()): IsoDate {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

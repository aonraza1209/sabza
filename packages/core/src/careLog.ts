// What may be typed in Log care, and the log copied out of the online tracker.
import { z } from 'zod';
import { TASK_TYPES, type Outcome, type TaskType } from './care';
import { addDays, type IsoDate } from './dates';
import type { EventInput, JobInput } from './household';
import { calendarDate } from './plant';

export const MAX_WATER_ML = 20_000;
export const MAX_NOTE = 500;
export const MAX_LOG_ROWS = 5000;

const waterMl = (v: string) => /^\d{1,5}$/.test(v) && Number(v) >= 1 && Number(v) <= MAX_WATER_ML;

/** The Log care form. Every value is a string, as typed. */
export const careForm = (today: IsoDate) =>
  z
    .object({
      plantId: z.string().min(1, 'Choose a plant.'),
      taskType: z.enum(TASK_TYPES),
      outcome: z.enum(['done', 'still_wet', 'skipped']),
      done_on: calendarDate.refine((d) => d <= today, 'Choose today’s date or an earlier one.'),
      amount_ml: z
        .string()
        .trim()
        .refine((v) => v === '' || waterMl(v), `Enter a whole number from 1 to ${MAX_WATER_ML}.`),
      notes: z.string().trim().max(MAX_NOTE, `Use ${MAX_NOTE} characters or fewer.`),
    })
    .refine((v) => v.outcome !== 'still_wet' || v.taskType === 'water', {
      path: ['outcome'],
      message: 'Only a soil check can be “still wet”.',
    })
    .transform((v) => ({ ...v, amount_ml: v.amount_ml === '' ? null : Number(v.amount_ml) }));
export type CareFormInput = z.input<ReturnType<typeof careForm>>;
export type CareFormOutput = z.output<ReturnType<typeof careForm>>;

/** Splits a log, newest first, into one group for each day. */
export function byDay<E extends { done_on: IsoDate }>(log: readonly E[]) {
  const days: { day: IsoDate; entries: E[] }[] = [];
  for (const entry of log) {
    const last = days.at(-1);
    if (last?.day === entry.done_on) last.entries.push(entry);
    else days.push({ day: entry.done_on, entries: [entry] });
  }
  return days;
}

// ---- the tracker's log: Log > Copy as CSV, newest entry first ----

export interface TrackerRow {
  day: IsoDate;
  plant: string;
  task: string;
  outcome: Outcome;
  amountMl: number | null;
  note: string;
}

const HEADER = 'date,plant,task,result,ml,note';
const RESULTS: Record<string, Outcome> = { done: 'done', wet: 'still_wet', skipped: 'skipped' };
const TASKS: Record<string, TaskType> = {
  water: 'water',
  fertilise: 'fertilise',
  'clean leaves': 'clean',
  'pest check': 'pest_check',
  prune: 'prune',
  'repot or refresh soil': 'repot',
  'other care': 'custom',
};

function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === '\n') {
      row.push(cell);
      cell = '';
      if (c === '\n') {
        rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  rows.push([...row, cell]);
  return rows.filter((r) => r.some((value) => value.trim() !== ''));
}

/** Reads the copied log. Null when it isn't one. `unreadable` counts lines that make no sense. */
export function readTrackerLog(
  text: string,
  today: IsoDate,
): { rows: TrackerRow[]; unreadable: number } | null {
  const [header, ...lines] = csvRows(text.replace(/\r\n?/g, '\n').trim());
  if (header?.join(',') !== HEADER || lines.length > MAX_LOG_ROWS) return null;
  const rows = lines.flatMap((line): TrackerRow[] => {
    // The tracker puts ' before =, +, - and @, so a spreadsheet doesn't run them.
    const [day = '', plant = '', task = '', result = '', ml = '', note = ''] = line.map((v) =>
      v.replace(/^'(?=[=+\-@])/, '').trim(),
    );
    const outcome = Object.hasOwn(RESULTS, result) ? RESULTS[result] : undefined;
    const ok =
      line.length === 6 &&
      outcome &&
      calendarDate.safeParse(day).success &&
      day <= today &&
      (outcome !== 'still_wet' || task === 'Water') &&
      (ml === '' || waterMl(ml)) &&
      note.length <= MAX_NOTE;
    return ok ? [{ day, plant, task, outcome, amountMl: ml ? Number(ml) : null, note }] : [];
  });
  return { rows, unreadable: lines.length - rows.length };
}

export interface NewCare {
  plantId: string;
  jobId?: string;
  taskType?: TaskType;
  outcome: Outcome;
  done_on: IsoDate;
  amount_ml: number | null;
  notes: string;
  logged_at: string;
}

const key = (text: string) => text.trim().toLowerCase();

/** Fits the tracker's entries to this household, and leaves out the ones already logged here. */
export function newCare(
  rows: readonly TrackerRow[],
  home: {
    plants: readonly { id: string; name: string }[];
    jobs: readonly JobInput[];
    events: readonly Pick<EventInput, 'plantId' | 'jobId' | 'taskType' | 'outcome' | 'doneOn'>[];
  },
): { entries: NewCare[]; here: number; missing: string[] } {
  const plants = new Map([...home.plants].reverse().map((p) => [key(p.name), p.id]));
  const doneJobs = new Set(home.events.map((e) => e.jobId));
  const sameAs = (...parts: string[]) => parts.join('|');
  const had = new Map<string, number>();
  for (const e of home.events) {
    const k = sameAs(e.plantId, e.taskType, e.outcome, e.doneOn);
    had.set(k, (had.get(k) ?? 0) + 1);
  }

  const entries: NewCare[] = [];
  const missing = new Set<string>();
  let here = 0;
  [...rows].reverse().forEach((row, i) => {
    const plantId = plants.get(key(row.plant));
    if (!plantId) return void missing.add(row.plant || 'A removed plant');
    const known = Object.hasOwn(TASKS, key(row.task)) ? TASKS[key(row.task)] : undefined;
    const job = known
      ? undefined
      : home.jobs.find((j) => j.plantId === plantId && key(j.label) === key(row.task));
    const taskType = known ?? 'custom';
    const k = sameAs(plantId, taskType, row.outcome, row.day);
    const count = job ? 0 : (had.get(k) ?? 0);
    if (job ? doneJobs.has(job.id) : count > 0) {
      here += 1;
      had.set(k, count - 1);
      return;
    }
    if (job) doneJobs.add(job.id);
    // A job this household doesn't have is kept as other care, with its name in the note.
    const notes = known || job ? row.note : [row.task, row.note].filter(Boolean).join('. ');
    entries.push({
      plantId,
      ...(job ? { jobId: job.id } : { taskType }),
      outcome: row.outcome,
      done_on: row.day,
      amount_ml: row.amountMl,
      notes: notes.slice(0, MAX_NOTE),
      // The copy has no times, only an order. The day before is earlier than anything logged
      // here on that day, in any time zone.
      logged_at: new Date(Date.parse(`${addDays(row.day, -1)}T00:00:00Z`) + i * 1000).toISOString(),
    });
  });
  return { entries, here, missing: [...missing] };
}

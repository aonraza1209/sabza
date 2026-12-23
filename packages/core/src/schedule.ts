// What may be typed in the care schedule editor. Every value is a string, as typed.
import { z } from 'zod';
import type { TaskType } from './care';
import { calendarDate, MAX_INTERVAL_DAYS, MAX_SOIL_DAYS } from './plant';

export const MAX_FEED_ML = 20_000;
export const MAX_LABEL_DOSE = 100;
export const MAX_TIP = 200;
export const ALL_MONTHS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const wholeNumber = (max: number, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => /^\d{1,5}$/.test(v) && Number(v) >= 1 && Number(v) <= max, message)
    .transform(Number);
const orEmpty = <T extends z.ZodType>(schema: T) =>
  z.union([
    z
      .string()
      .trim()
      .length(0)
      .transform(() => null),
    schema,
  ]);

export const planForm = (task: TaskType) => {
  const max = task === 'water' ? MAX_SOIL_DAYS : MAX_INTERVAL_DAYS;
  const days = wholeNumber(max, `Enter a number of days from 1 to ${max}.`);
  return z.object({
    label:
      task === 'custom'
        ? z.string().trim().min(1, 'Name the task.').max(60, 'Use 60 characters or fewer.')
        : z.string().transform(() => null),
    winterDays: days,
    summerDays: days,
    /** All twelve are saved as none, which means all year. */
    months: z
      .array(z.number().int().min(1).max(12))
      .min(1, 'Choose at least one month.')
      .transform((m) => (m.length === 12 ? [] : [...m].sort((a, b) => a - b))),
    startOn: calendarDate,
  });
};
export type PlanFormInput = z.input<ReturnType<typeof planForm>>;

export const feedForm = z.object({
  /** Percent of the label's dose. */
  strength: z.enum(['', '25', '50', '100']).transform((v) => (v === '' ? null : Number(v))),
  feedMl: orEmpty(wholeNumber(MAX_FEED_ML, `Enter a whole number from 1 to ${MAX_FEED_ML}.`)),
  tip: z.string().trim().max(MAX_TIP, `Use ${MAX_TIP} characters or fewer.`),
});
export type FeedFormInput = z.input<typeof feedForm>;

const dose = z
  .string()
  .trim()
  .transform((v) => v.replace(',', '.'))
  .refine(
    (v) => /^\d{1,3}(\.\d{1,2})?$/.test(v) && Number(v) > 0 && Number(v) <= MAX_LABEL_DOSE,
    `Enter a number up to ${MAX_LABEL_DOSE}, such as 2.5.`,
  )
  .transform(Number);

export const fertiliserForm = z.object({
  name: z.string().trim().min(1, 'Name the fertiliser.').max(60, 'Use 60 characters or fewer.'),
  dose: orEmpty(dose),
  unit: z.enum(['ml', 'g']),
});
export type FertiliserFormInput = z.input<typeof fertiliserForm>;
export type FertiliserFormValues = z.output<typeof fertiliserForm>;

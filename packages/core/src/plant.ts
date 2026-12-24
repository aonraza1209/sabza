// What may be typed about a plant, and the file that brings plants in from elsewhere.
import { z } from 'zod';
import { TASK_TYPES } from './care';
import { addDays, type IsoDate } from './dates';
import { lightSpot } from './light';

export const MAX_SOIL_DAYS = 90;
export const MAX_INTERVAL_DAYS = 730;
export const MAX_IMPORT_PLANTS = 200;
export const MIN_POT_CM = 5;
export const MAX_POT_CM = 100;

const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer.`);
const name = text(60).min(1, 'Give the plant a name.');
const isDate = (value: string) => {
  try {
    return addDays(value, 0) === value;
  } catch {
    return false;
  }
};
export const calendarDate = z.string().refine(isDate, 'Choose a date.');
const date = calendarDate;
const soilDays = z
  .string()
  .trim()
  .refine(
    (v) => /^\d{1,3}$/.test(v) && Number(v) >= 1 && Number(v) <= MAX_SOIL_DAYS,
    `Enter a number of days from 1 to ${MAX_SOIL_DAYS}.`,
  )
  .transform(Number);

export const potWidth = z
  .string()
  .trim()
  .refine(
    (v) => v === '' || (/^\d{1,3}$/.test(v) && Number(v) >= MIN_POT_CM && Number(v) <= MAX_POT_CM),
    `Enter a whole number of cm from ${MIN_POT_CM} to ${MAX_POT_CM}.`,
  )
  .transform((v) => (v === '' ? null : Number(v)));

const details = {
  name,
  species: text(60),
  location: text(60),
  pot: text(80),
  notes: text(1000),
  dry_to: z.enum(['top', 'half']),
};

/** The Add and Edit plant form. Every value is a string, as typed. */
export const plantForm = (today: IsoDate) =>
  z.object({
    ...details,
    light: lightSpot,
    pot_width_cm: potWidth,
    winterDays: soilDays,
    summerDays: soilDays,
    repotted_on: z
      .union([z.literal('').transform(() => null), date])
      .refine((d) => d === null || d <= today, 'Choose today’s date or an earlier one.'),
    has_drainage: z.enum(['', 'yes', 'no']).transform((v) => (v === '' ? null : v === 'yes')),
    condition: z.enum(['', 'good', 'fair', 'poor']).transform((v) => (v === '' ? null : v)),
  });
export type PlantFormInput = z.input<ReturnType<typeof plantForm>>;
export type PlantFormValues = z.output<ReturnType<typeof plantForm>>;

const interval = z.number().int().min(1).max(MAX_INTERVAL_DAYS);
const boost = z.object({ days: interval, until: date });
const plans = z.partialRecord(
  z.enum(TASK_TYPES).exclude(['custom']),
  z.object({
    summerDays: interval.optional(),
    winterDays: interval.optional(),
    startOn: date.optional(),
    boost: boost.optional(),
  }),
);

const importedPlant = z.object({
  name,
  species: details.species.default(''),
  location: details.location.default(''),
  pot: details.pot.default(''),
  notes: details.notes.default(''),
  dry_to: details.dry_to.default('top'),
  condition: z.enum(['good', 'fair', 'poor']).nullable().default(null),
  condition_on: date.nullable().default(null),
  has_drainage: z.boolean().nullable().default(null),
  repotted_on: date.nullable().default(null),
  plans: plans.default({}),
  jobs: z.array(text(120).min(1)).max(50).default([]),
  photo: z
    .string()
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/)
    .optional(),
});
export type ImportedPlant = z.output<typeof importedPlant>;

const plantFile = z.object({
  sabza: z.literal(1),
  plants: z.array(importedPlant).min(1).max(MAX_IMPORT_PLANTS),
});

/** Reads a plants file. Null when it isn't one. */
export function readPlantFile(contents: string): ImportedPlant[] | null {
  try {
    const file = plantFile.safeParse(JSON.parse(contents));
    return file.success ? file.data.plants : null;
  } catch {
    return null;
  }
}

/** Leaves out plants the household already has, by name, so importing twice adds nothing. */
export function newPlants(file: readonly ImportedPlant[], have: readonly { name: string }[]) {
  const key = (p: { name: string }) => p.name.trim().toLowerCase();
  const seen = new Set(have.map(key));
  return file.filter((p) => !seen.has(key(p)) && seen.add(key(p)));
}

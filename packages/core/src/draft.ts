// The draft of a new plant: from the AI's plan to a form the person checks, and from there to what is saved.
import { z } from 'zod';
import { feedingPlanFor } from './feeding';
import { lightForm, lightNeedsFor } from './light';
import { MAX_ABOUT, MAX_GUIDE, MAX_SAFETY, type AiPlan, type Match } from './newPlant';
import { plantForm } from './plant';
import { ALL_MONTHS, feedForm, planForm } from './schedule';
import type { IsoDate } from './dates';

const MAX_SPECIES = 60;
const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer.`);
/** The longer texts about a plant. Also in the Edit plant form. */
export const guideFields = {
  about: text(MAX_ABOUT),
  safety: text(MAX_SAFETY),
  soil: text(MAX_GUIDE),
  pruning: text(MAX_GUIDE),
};

/** The Add and Edit plant form, with those texts. */
export const plantDetailsForm = (today: IsoDate) => plantForm(today).extend(guideFields);
export type PlantDetailsInput = z.input<ReturnType<typeof plantDetailsForm>>;
export type PlantDetails = z.output<ReturnType<typeof plantDetailsForm>>;

/** 'Golden pothos (Epipremnum aureum)'. The scientific name settles which plant is meant. */
export function speciesName({ common, scientific }: Pick<Match, 'common' | 'scientific'>): string {
  const both = `${common} (${scientific})`;
  const plain = !scientific || common.toLowerCase().includes(scientific.toLowerCase());
  return plain || both.length > MAX_SPECIES ? common.slice(0, MAX_SPECIES) : both;
}

const shown = (months: readonly number[]) => [...(months.length ? months : ALL_MONTHS)];

/**
 * The AI's plan as the draft form's starting values. For the types Sabza has sources for, its own
 * feeding and light tables take the place of the AI's figures.
 */
export function draftFrom(plan: AiPlan, species: string, light: LightSpot): DraftInput {
  const feeding = feedingPlanFor(species);
  const needs = lightNeedsFor(species) ?? plan.light;
  const feed = feeding
    ? { ...feeding, strength: String(feeding.strength) as Strength }
    : (plan.feed ?? { strength: '' as Strength, days: 30, months: [], tip: '' });
  return {
    name: species.replace(/ \(.*\)$/, ''),
    species,
    location: '',
    light,
    pot: '',
    pot_width_cm: '',
    notes: '',
    dry_to: plan.water.dry_to,
    winterDays: String(plan.water.winter_days),
    summerDays: String(plan.water.summer_days),
    repotted_on: '',
    has_drainage: '',
    condition: '',
    about: plan.about,
    safety: plan.safety,
    soil: plan.soil,
    pruning: plan.pruning,
    repotDays: String(plan.repot_days),
    feeds: feeding || plan.feed ? 'yes' : 'no',
    feedDays: String(feed.days),
    feedMonths: shown(feed.months),
    strength: feed.strength,
    feedTip: feed.tip,
    prunes: plan.prune ? 'yes' : 'no',
    pruneDays: String(plan.prune?.days ?? 180),
    pruneMonths: shown(plan.prune?.months ?? []),
    best: needs?.best ?? '',
    lowest: needs?.lowest ?? 'low',
    strongest: needs?.strongest ?? 'bright',
    lightTip: needs?.tip ?? '',
  };
}
type Strength = z.input<typeof feedForm>['strength'];
type LightSpot = z.input<typeof lightForm>['spot'];

const days = planForm('repot').shape.summerDays;
const months = planForm('repot').shape.months;
const yesNo = z.enum(['yes', 'no']);

/** The draft, checked. Hidden parts aren't checked: a plant that isn't fed needs no months. */
export const draftForm = (today: IsoDate) =>
  z
    .object({
      ...plantForm(today).shape,
      ...guideFields,
      repotDays: days,
      feeds: yesNo,
      feedDays: z.string(),
      feedMonths: z.array(z.number()),
      strength: feedForm.shape.strength,
      feedTip: feedForm.shape.tip,
      prunes: yesNo,
      pruneDays: z.string(),
      pruneMonths: z.array(z.number()),
      best: lightForm.in.shape.best,
      lowest: lightForm.in.shape.lowest,
      strongest: lightForm.in.shape.strongest,
      lightTip: lightForm.in.shape.tip,
    })
    .transform((v, ctx) => {
      const check = <T>(schema: z.ZodType<T>, value: unknown, path: string): T | null => {
        const read = schema.safeParse(value);
        if (read.success) return read.data;
        ctx.addIssue({ code: 'custom', path: [path], message: read.error.issues[0]!.message });
        return null;
      };
      const part = (on: string, d: string, m: number[], name: string) => {
        if (on === 'no') return null;
        const every = check(days, d, `${name}Days`);
        const active = check(months, m, `${name}Months`);
        return every && active ? { days: every, months: active } : null;
      };
      const light = lightForm.safeParse({
        spot: v.light ?? '',
        best: v.best ?? '',
        lowest: v.lowest,
        strongest: v.strongest,
        tip: v.lightTip,
      });
      if (!light.success)
        for (const issue of light.error.issues) ctx.addIssue({ code: 'custom', path: [...issue.path], message: issue.message }); // prettier-ignore
      const feed = part(v.feeds, v.feedDays, v.feedMonths, 'feed');
      return {
        plant: {
          name: v.name,
          species: v.species,
          location: v.location,
          light: v.light,
          pot_width_cm: v.pot_width_cm,
          has_drainage: v.has_drainage,
          dry_to: v.dry_to,
          about: v.about,
          safety: v.safety,
          soil: v.soil,
          pruning: v.pruning,
        },
        water: { winterDays: v.winterDays, summerDays: v.summerDays },
        repotDays: v.repotDays,
        feed: feed && { ...feed, strength: v.strength, tip: v.feedTip },
        prune: part(v.prunes, v.pruneDays, v.pruneMonths, 'prune'),
        needs: light.success ? light.data.needs : null,
      };
    });
export type DraftInput = z.input<ReturnType<typeof draftForm>>;
export type Draft = z.output<ReturnType<typeof draftForm>>;

// How a care plan and a feed are worded.
import { ALL_MONTHS, feedAmount, mixPerLitre, type DoseUnit, type FeedingPlan } from '@core';
import type { CarePlanRow, FertiliserRow, PlantRow } from '@/lib/data/rows';

const monthName = (month: number) =>
  new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2026, month - 1, 1)),
  );

/** 'March to May and October'. Empty when it is all year. */
export function monthsWords(months: readonly number[]): string {
  if (!months.length || months.length === 12) return '';
  const runs: [number, number][] = [];
  for (const month of ALL_MONTHS.filter((m) => months.includes(m))) {
    const last = runs.at(-1);
    if (last && last[1] === month - 1) last[1] = month;
    else runs.push([month, month]);
  }
  // November to February is one stretch, not two.
  if (runs.length > 1 && runs[0]![0] === 1 && runs.at(-1)![1] === 12)
    runs.push([runs.pop()![0], runs.shift()![1]]);
  const words = runs.map(([a, b]) =>
    a === b ? monthName(a) : `${monthName(a)} to ${monthName(b)}`,
  );
  return new Intl.ListFormat('en-GB').format(words);
}

/** 'Every 10 days in winter, 7 in summer', or 'Every 30 days, March to August'. */
export function everyWords(winterDays: number, summerDays: number, months: readonly number[] = []) {
  const days = (n: number) => (n === 1 ? 'day' : `${n} days`);
  const every =
    winterDays === summerDays
      ? `Every ${days(winterDays)}`
      : `Every ${days(winterDays)} in winter, ${summerDays} in summer`;
  return [every, monthsWords(months)].filter(Boolean).join(', ');
}

const SHARES: Record<number, string> = { 25: 'a quarter of', 50: 'half', 100: 'all of' };
const STRENGTHS: Record<number, string> = {
  25: 'Quarter strength',
  50: 'Half strength',
  100: 'Full strength',
};
const share = (strength: number) => SHARES[strength] ?? `${strength}% of`;

/** 'Quarter strength, every 49 days, March to August' */
export function feedingWords(plan: Pick<FeedingPlan, 'strength' | 'days' | 'months'>): string {
  const every = everyWords(plan.days, plan.days, plan.months);
  const strength = STRENGTHS[plan.strength] ?? `${plan.strength}% strength`;
  return `${strength}, ${every[0]!.toLowerCase()}${every.slice(1)}`;
}

export const amountWords = (ml: number) =>
  ml < 1000 ? `${ml} ml` : ml === 1000 ? '1 litre' : `${ml / 1000} litres`;

export interface Feed {
  strength: number | null;
  /** Null to work it out from the pot. */
  feedMl: number | null;
  tip: string;
  fertiliser: { name: string; dose: number | null; unit: DoseUnit } | null;
}

/** What to mix and how much to give. Empty while the strength isn't set. */
export function feedWords(
  feed: Feed,
  plant: Pick<PlantRow, 'pot_width_cm' | 'has_drainage' | 'condition'>,
): string {
  if (!feed.strength) return '';
  const give = feed.feedMl ?? feedAmount(plant.pot_width_cm ?? null, plant.has_drainage ?? null);
  const { name, dose, unit } = feed.fertiliser ?? { name: '', dose: null, unit: 'ml' };
  const of = name ? ` of ${name}` : '';
  return [
    dose
      ? `Mix ${mixPerLitre(dose, feed.strength)} ${unit}${of} into ${give && give > 1000 ? 'each' : '1'} litre of water.`
      : `Mix ${name || 'the feed'} with ${share(feed.strength)} the dose on its label.`,
    give ? `Give about ${amountWords(give)}, on damp soil.` : 'Give it on damp soil.',
    plant.condition === 'poor' ? 'Wait for new growth first.' : '',
    feed.tip,
  ]
    .filter(Boolean)
    .join(' ');
}

export function feedOf(plan: CarePlanRow, fertilisers: readonly FertiliserRow[]): Feed {
  const used = fertilisers.find((f) => f.id === plan.fertiliser_id);
  return {
    strength: plan.feed_strength ?? null,
    feedMl: plan.feed_ml ?? null,
    tip: plan.feed_tip ?? '',
    fertiliser: used
      ? { name: used.name, dose: used.label_dose ?? null, unit: used.dose_unit ?? 'ml' }
      : null,
  };
}

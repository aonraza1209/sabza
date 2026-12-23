// The fertiliser plan: a starting plan by plant type, how much to mix, and how much to give.
// Where the numbers come from: BACKLOG.md, item 1.

/** 15% of a pot's volume, as mixed feed. Between these widths the amount is in proportion. */
const FEED_BY_WIDTH: readonly (readonly [cm: number, ml: number])[] = [
  [12, 150],
  [15, 300],
  [20, 650],
  [25, 1200],
];
/** Without a drainage hole the extra can't run out. */
export const NO_DRAINAGE_SHARE = 0.5;
export const DEFAULT_FEEDING_MONTHS: readonly number[] = [3, 4, 5, 6, 7, 8, 9, 10];
export const DEFAULT_FEEDING_DAYS = 30;
export const DEFAULT_STRENGTH = 50;

export type DoseUnit = 'ml' | 'g';

export interface FeedingPlan {
  /** Percent of the dose on the label. */
  strength: number;
  days: number;
  months: readonly number[];
  tip: string;
}

const SPRING_SUMMER = [3, 4, 5, 6, 7, 8];
/** The first match wins. "Devil's ivy" is a pothos and "baby rubber plant" isn't a rubber plant. */
const TYPES: readonly (readonly [match: RegExp, plan: FeedingPlan])[] = [
  [/pothos|epipremnum|devil.?s ivy/i, { strength: 50, days: 60, months: SPRING_SUMMER, tip: '' }],
  [/english ivy|hedera|^\s*ivy\s*$/i, { strength: 50, days: 30, months: [3, 4, 5, 10], tip: 'Stop if it stops growing in the heat.' }], // prettier-ignore
  [/peace lil|spathiphyllum/i, { strength: 25, days: 49, months: SPRING_SUMMER, tip: 'Brown leaf tips can mean too much feed.' }], // prettier-ignore
  [/money tree|pachira/i, { strength: 50, days: 30, months: SPRING_SUMMER, tip: '' }],
  [/^(?!.*baby).*rubber (plant|tree)|ficus elastica/i, { strength: 50, days: 30, months: SPRING_SUMMER, tip: 'In bright light and growing well, every 14 days is fine.' }], // prettier-ignore
];

/** The starting plan for a plant's type. Null when the type isn't one we have a source for. */
export function feedingPlanFor(species: string): FeedingPlan | null {
  return TYPES.find(([match]) => match.test(species))?.[1] ?? null;
}

/** About how much mixed feed a pot takes, in ml. Null when its width isn't known. */
export function feedAmount(widthCm: number | null, hasDrainage: boolean | null): number | null {
  if (!widthCm) return null;
  const first = FEED_BY_WIDTH[0]!;
  const last = FEED_BY_WIDTH.at(-1)!;
  let ml: number;
  if (widthCm <= first[0]) ml = first[1] * (widthCm / first[0]) ** 3;
  else if (widthCm >= last[0]) ml = last[1] * (widthCm / last[0]) ** 3;
  else {
    const i = FEED_BY_WIDTH.findIndex(([cm]) => cm > widthCm);
    const [lowCm, lowMl] = FEED_BY_WIDTH[i - 1]!;
    const [highCm, highMl] = FEED_BY_WIDTH[i]!;
    ml = lowMl + ((widthCm - lowCm) / (highCm - lowCm)) * (highMl - lowMl);
  }
  if (hasDrainage === false) ml *= NO_DRAINAGE_SHARE;
  const step = ml < 100 ? 10 : ml < 1000 ? 25 : 100;
  return Math.max(step, Math.round(ml / step) * step);
}

/** Fertiliser for each litre of water: the label's dose × the strength. */
export function mixPerLitre(labelDose: number, strength: number): number {
  return Math.max(1, Math.round(labelDose * strength)) / 100;
}

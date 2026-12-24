// The light a plant needs, and whether its spot gives it. Where the needs come from: BACKLOG.md, item 3.
import { z } from 'zod';
import { plantTypeOf, type PlantType } from './plantType';

/** Darkest first. Bright means near a window, with no sun on the leaves. */
export const LIGHT_LEVELS = ['low', 'medium', 'bright', 'direct'] as const;
export type LightLevel = (typeof LIGHT_LEVELS)[number];
export const MAX_LIGHT_TIP = 200;

export interface LightNeeds {
  best: LightLevel;
  /** The darkest and the strongest light it copes with. Anything outside is to be avoided. */
  lowest: LightLevel;
  strongest: LightLevel;
  tip: string;
}

const NEEDS: Record<PlantType, LightNeeds> = {
  ivy: { best: 'bright', lowest: 'low', strongest: 'bright', tip: 'It grows slower in less light, and patterned leaves may turn plain green.' }, // prettier-ignore
  peace_lily: { best: 'bright', lowest: 'low', strongest: 'bright', tip: 'Fewer flowers in low light. Direct sun scorches the leaves.' }, // prettier-ignore
  pothos: { best: 'bright', lowest: 'low', strongest: 'bright', tip: 'Patterned leaves may lose colour in low light.' }, // prettier-ignore
  money_tree: { best: 'bright', lowest: 'medium', strongest: 'bright', tip: 'Low light makes it leggy. Direct sun can damage the leaves.' }, // prettier-ignore
  rubber_plant: { best: 'bright', lowest: 'low', strongest: 'direct', tip: 'Morning light from an east window is best. Too much strong sun can scorch the leaves.' }, // prettier-ignore
};

/** What a plant's type needs. Null when the type isn't one we have a source for. */
export function lightNeedsFor(species: string): LightNeeds | null {
  const type = plantTypeOf(species);
  return type && NEEDS[type];
}

const rank = (level: LightLevel) => LIGHT_LEVELS.indexOf(level);

/** The levels it copes with besides the best one, and the levels to avoid. Darkest first. */
export function lightRange({ best, lowest, strongest }: LightNeeds) {
  const fine = (l: LightLevel) => rank(l) >= rank(lowest) && rank(l) <= rank(strongest);
  return {
    copes: LIGHT_LEVELS.filter((l) => fine(l) && l !== best),
    avoid: LIGHT_LEVELS.filter((l) => !fine(l)),
  };
}

export type LightFit = 'good' | 'copes' | 'too_dark' | 'too_bright';

export function lightFit(spot: LightLevel, needs: LightNeeds): LightFit {
  if (rank(spot) < rank(needs.lowest)) return 'too_dark';
  if (rank(spot) > rank(needs.strongest)) return 'too_bright';
  return spot === needs.best ? 'good' : 'copes';
}

const level = z.enum(LIGHT_LEVELS);
export const lightSpot = z.enum(['', ...LIGHT_LEVELS]).transform((v) => (v === '' ? null : v));

/** The Light form. With no best light chosen, the plant's needs aren't set. */
export const lightForm = z
  .object({
    spot: lightSpot,
    best: lightSpot,
    lowest: level,
    strongest: level,
    tip: z.string().trim().max(MAX_LIGHT_TIP, `Use ${MAX_LIGHT_TIP} characters or fewer.`),
  })
  .superRefine((v, ctx) => {
    if (!v.best) return;
    const wrong = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    if (rank(v.lowest) > rank(v.best))
      wrong('lowest', 'This can’t be brighter than the best light.');
    if (rank(v.strongest) < rank(v.best))
      wrong('strongest', 'This can’t be darker than the best light.');
  })
  .transform(({ spot, best, lowest, strongest, tip }) => ({
    spot,
    needs: best && ({ best, lowest, strongest, tip } satisfies LightNeeds),
  }));
export type LightFormInput = z.input<typeof lightForm>;

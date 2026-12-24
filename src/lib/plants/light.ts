// How light is worded, and which needs count for a plant.
import {
  lightFit,
  lightNeedsFor,
  lightRange,
  type LightFit,
  type LightLevel,
  type LightNeeds,
} from '@core';
import type { PlantRow } from '@/lib/data/rows';

export const LIGHT_NAMES: Record<LightLevel, string> = {
  low: 'Low',
  medium: 'Medium',
  bright: 'Bright',
  direct: 'Direct sun',
};
/** How to tell which light a spot gets. */
export const SPOT_HINTS: Record<LightLevel | '', string> = {
  '': 'Look around midday: how close is the window, and does sun fall on the leaves?',
  low: 'By a north window, or a few steps back from an east one.',
  medium: 'By an east window, or a few steps back from a south or west one.',
  bright: 'Right by a south or west window, with no sun on the leaves.',
  direct: 'Sun falls on the leaves for part of the day.',
};
export const LIGHT_CHOICES = (['low', 'medium', 'bright', 'direct'] as const).map(
  (l) => [l, LIGHT_NAMES[l]] as const,
);

type Light = Pick<
  PlantRow,
  'species' | 'light_best' | 'light_lowest' | 'light_strongest' | 'light_tip'
>;

/** Its own needs if someone set them, or the usual for its type. */
export function needsOf(plant: Light): LightNeeds | null {
  const { light_best: best, light_lowest: lowest, light_strongest: strongest } = plant;
  if (best && lowest && strongest) return { best, lowest, strongest, tip: plant.light_tip ?? '' };
  return lightNeedsFor(plant.species ?? '');
}

/** 'Low or medium light', 'Low light or direct sun' */
function levels(list: readonly LightLevel[]): string {
  const lit = list.filter((l) => l !== 'direct').map((l) => LIGHT_NAMES[l].toLowerCase());
  const or = new Intl.ListFormat('en-GB', { type: 'disjunction' });
  const words = or.format([
    ...(lit.length ? [`${or.format(lit)} light`] : []),
    ...(list.includes('direct') ? ['direct sun'] : []),
  ]);
  return words && words[0]!.toUpperCase() + words.slice(1);
}

/** The lines about what a plant needs. Lines with nothing to say are left out. */
export function needsWords(needs: LightNeeds): [string, string][] {
  const { copes, avoid } = lightRange(needs);
  const lines: [string, string][] = [
    ['Best', levels([needs.best])],
    ['Copes with', levels(copes)],
    ['Avoid', levels(avoid)],
  ];
  return lines.filter(([, words]) => words);
}

/** What to say about the spot. A mismatch is a note, never a task. */
export function spotNote(
  plant: Light & Pick<PlantRow, 'light'>,
): { fit: LightFit; mismatch: boolean; text: string } | null {
  const needs = needsOf(plant);
  if (!needs || !plant.light) return null;
  const fit = lightFit(plant.light, needs);
  const text = {
    good: 'This spot suits it',
    copes: `It copes here. ${levels([needs.best])} suits it best`,
    too_dark: 'Needs brighter light than this spot',
    too_bright:
      plant.light === 'direct' ? 'Needs a spot out of direct sun' : 'Needs less light than this spot', // prettier-ignore
  }[fit];
  return { fit, mismatch: fit === 'too_dark' || fit === 'too_bright', text };
}

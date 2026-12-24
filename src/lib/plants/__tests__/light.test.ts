import { expect, it } from '@jest/globals';
import type { LightLevel } from '@core';
import type { PlantRow } from '@/lib/data/rows';
import { needsOf, needsWords, spotNote } from '../light';

const plant = (species: string, light: LightLevel | null, own: Partial<PlantRow> = {}) =>
  ({ species, light, ...own }) as PlantRow;

it('words what a plant needs', () => {
  expect(needsWords(needsOf(plant('Peace lily', null))!)).toEqual([
    ['Best', 'Bright light'],
    ['Copes with', 'Low or medium light'],
    ['Avoid', 'Direct sun'],
  ]);
  expect(needsWords(needsOf(plant('Money tree', null))!)[2]).toEqual([
    'Avoid',
    'Low light or direct sun',
  ]);
  expect(needsWords(needsOf(plant('Rubber plant', null))!)).toHaveLength(2); // nothing to avoid
});
it('notes a spot that doesn’t suit the plant', () => {
  const note = (species: string, light: LightLevel) => spotNote(plant(species, light));
  expect(note('Money tree', 'low')).toMatchObject({ mismatch: true, text: 'Needs brighter light than this spot' }); // prettier-ignore
  expect(note('Peace lily', 'direct')).toMatchObject({ mismatch: true, text: 'Needs a spot out of direct sun' }); // prettier-ignore
  expect(note('Peace lily', 'low')).toMatchObject({ mismatch: false, text: 'It copes here. Bright light suits it best' }); // prettier-ignore
  expect(note('Peace lily', 'bright')).toMatchObject({ mismatch: false, text: 'This spot suits it' }); // prettier-ignore
});
it('says nothing until both the spot and the needs are known', () => {
  expect(spotNote(plant('Peace lily', null))).toBeNull();
  expect(spotNote(plant('Fern', 'low'))).toBeNull();
});
it('uses the plant’s own needs before its type’s', () => {
  const own = { light_best: 'low', light_lowest: 'low', light_strongest: 'medium' } as const;
  expect(spotNote(plant('Peace lily', 'bright', own))?.text).toBe('Needs less light than this spot'); // prettier-ignore
  expect(spotNote(plant('Fern', 'low', own))?.fit).toBe('good');
});

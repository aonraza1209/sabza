import { describe, expect, it } from '@jest/globals';
import { newPlants, plantForm, readPlantFile, type PlantFormInput } from '../index';

const typed: PlantFormInput = {
  name: ' Curly ivy ',
  species: 'English ivy',
  location: '',
  light: '',
  pot: '',
  pot_width_cm: '',
  notes: '',
  dry_to: 'top',
  winterDays: '7',
  summerDays: '5',
  repotted_on: '',
  has_drainage: '',
  condition: '',
};
const form = plantForm('2026-12-23');
const wrong = (change: Partial<PlantFormInput>) =>
  form.safeParse({ ...typed, ...change }).error?.issues.map((i) => i.path[0]);

describe('plant form', () => {
  it('turns what was typed into what is saved', () => {
    expect(form.parse(typed)).toMatchObject({
      name: 'Curly ivy',
      winterDays: 7,
      repotted_on: null,
      has_drainage: null,
      condition: null,
    });
    expect(form.parse({ ...typed, has_drainage: 'no', condition: 'fair' })).toMatchObject({
      has_drainage: false,
      condition: 'fair',
    });
  });
  it('refuses what the database would refuse', () => {
    expect(wrong({ name: '  ' })).toEqual(['name']);
    for (const winterDays of ['', '0', '91', '2.5', '-3', 'ten'])
      expect(wrong({ winterDays })).toEqual(['winterDays']);
    expect(wrong({ repotted_on: '2026-12-24' })).toEqual(['repotted_on']);
    expect(wrong({ repotted_on: '2026-02-30' })).toEqual(['repotted_on']);
    expect(wrong({ repotted_on: '2026-12-23' })).toBeUndefined();
  });
});

describe('plants file', () => {
  const file = (plant: object) => JSON.stringify({ sabza: 1, plants: [plant] });
  it('reads a plant and fills in what is missing', () => {
    expect(readPlantFile(file({ name: 'Ivy', jobs: ['Check for mites'] }))?.[0]).toMatchObject({
      name: 'Ivy',
      dry_to: 'top',
      condition: null,
      jobs: ['Check for mites'],
      plans: {},
    });
  });
  it('refuses anything else', () => {
    expect(readPlantFile('not json')).toBeNull();
    expect(readPlantFile('{"plants":[]}')).toBeNull();
    expect(readPlantFile(file({ name: '' }))).toBeNull();
    expect(readPlantFile(file({ name: 'Ivy', photo: 'https://example.com/a.jpg' }))).toBeNull();
    expect(readPlantFile(file({ name: 'Ivy', plans: { water: { winterDays: 0 } } }))).toBeNull();
  });
  it('leaves out plants that are already there', () => {
    const plants = readPlantFile(
      JSON.stringify({ sabza: 1, plants: [{ name: 'Ivy' }, { name: 'Lily' }, { name: 'lily' }] }),
    )!;
    expect(newPlants(plants, [{ name: ' IVY ' }]).map((p) => p.name)).toEqual(['Lily']);
  });
});

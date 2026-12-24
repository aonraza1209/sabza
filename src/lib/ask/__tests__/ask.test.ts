import { describe, expect, it } from '@jest/globals';
import { MAX_FACTS } from '@core';
import { factsAbout, type PlantFacts } from '../facts';
import { MAX_NOTES, problemWords, withAnswer } from '../words';

const TODAY = '2026-12-24';
const facts = (change: object = {}, plant: object = {}): PlantFacts =>
  ({
    plant: { id: 'ivy', name: 'Curly ivy', species: 'English ivy', dry_to: 'top', light: 'low', notes: 'Drops leaves', ...plant }, // prettier-ignore
    plans: [
      { id: 'w', task_type: 'water', summer_days: 5, winter_days: 7, active_months: [] },
      { id: 't', task_type: 'custom', custom_label: 'Turn the pot', summer_days: 7, winter_days: 7, active_months: [] }, // prettier-ignore
    ],
    fertilisers: [],
    jobs: [{ id: 'j', label: 'Check for mites' }],
    care: [{ kind: 'plan', plantId: 'ivy', planId: 'w', taskType: 'water', label: null, status: 'soon', next: { dueOn: '2026-12-29', lastDoneOn: '2026-12-22', wetStreak: 0 } }], // prettier-ignore
    log: [
      { entry: { done_on: '2026-12-22', task_type: 'water', outcome: 'done', amount_ml: 250, notes: 'From below' }, ownName: null }, // prettier-ignore
      { entry: { done_on: '2026-12-20', task_type: 'water', outcome: 'still_wet', amount_ml: null, notes: '' }, ownName: null }, // prettier-ignore
    ],
    earlier: [],
    ...change,
  }) as unknown as PlantFacts;

describe('factsAbout', () => {
  it('says what Sabza knows', () => {
    const text = factsAbout(facts(), TODAY);
    for (const line of [
      'Today: 2026-12-24 (winter schedule)',
      'Type: English ivy',
      'Drainage holes: not checked',
      'Light where it stands: Low',
      'Notes: Drops leaves',
      '- Water [water]: Every 7 days in winter, 5 in summer, next: In 5 days (2026-12-29)',
      '- Turn the pot [custom]: Every 7 days',
      '- Check for mites',
      '- 2026-12-22: Watered, 250 ml (From below)',
      '- 2026-12-20: Soil still wet',
    ])
      expect(text).toContain(line);
    expect(text).not.toMatch(/undefined|null|NaN/);
  });

  it('copes with a plant nothing is known about', () => {
    const text = factsAbout(facts({ plans: [], jobs: [], care: [], log: [] }, { species: '', light: null, notes: '' }), TODAY); // prettier-ignore
    expect(text).toContain('Type: not known');
    expect(text).toContain('nothing logged yet');
    expect(text).not.toMatch(/undefined|null|Notes:|Jobs to do/);
  });

  it('gives only recent care, and never more than may be sent', () => {
    const entry = { done_on: '2026-12-01', task_type: 'water', outcome: 'done', notes: 'n'.repeat(500) }; // prettier-ignore
    const log = Array.from({ length: 60 }, () => ({ entry, ownName: null }));
    const text = factsAbout(facts({ log }), TODAY);
    expect(text.length).toBeLessThanOrEqual(MAX_FACTS);
  });
});

it('says when the limit starts again, also at the end of a year', () => {
  expect(problemWords('limit', new Date('2026-12-24T08:00:00Z'))).toContain('from 1 January');
});

it('adds an answer to the notes only when it fits', () => {
  expect(withAnswer('Old', '24 Dec', 'Too wet.')).toBe('Old\n\n24 Dec: Too wet.');
  expect(withAnswer('', '24 Dec', 'Too wet.')).toBe('24 Dec: Too wet.');
  expect(withAnswer('x'.repeat(MAX_NOTES), '24 Dec', 'Too wet.')).toBeNull();
});

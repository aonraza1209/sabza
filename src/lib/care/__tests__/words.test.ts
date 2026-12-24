import { expect, it } from '@jest/globals';
import type { PlanItem } from '@core';
import type { PlantRow } from '@/lib/data/rows';
import { checkedWords, dryQuestion, dueWords, formatToday, guidance, loggedWords } from '../words';

const TODAY = '2026-12-23';
const item = (
  dueOn: string,
  status: PlanItem['status'],
  change: Partial<PlanItem> = {},
): PlanItem => ({
  kind: 'plan',
  plantId: 'ivy',
  planId: 'w',
  taskType: 'water',
  label: null,
  status,
  next: { dueOn, lastDoneOn: null, wetStreak: 0 },
  ...change,
});

it('words when care is due', () => {
  expect(dueWords(item('2026-12-22', 'overdue'), TODAY)).toBe('1 day late');
  expect(dueWords(item('2026-12-20', 'today'), TODAY)).toBe('Today'); // nothing logged yet
  expect(dueWords(item('2026-12-24', 'soon'), TODAY)).toBe('Tomorrow');
  expect(dueWords(item('2026-12-30', 'soon'), TODAY)).toBe('In 7 days');
  expect(dueWords(item('2027-03-01', 'later'), TODAY)).toBe('1 Mar 2027');
  expect(formatToday(TODAY)).toBe('Wed 23 Dec');
});

it('asks for a dry soil check, never for water regardless', () => {
  const plant = { name: 'Ivy', dry_to: 'top' } as PlantRow;
  expect(guidance(item(TODAY, 'today'), plant, TODAY)).toBe(
    'No watering logged yet. Water only if the top 2–3 cm is dry.',
  );
  const next = { dueOn: TODAY, lastDoneOn: '2026-12-22', wetStreak: 0 };
  expect(guidance(item(TODAY, 'today', { next }), { ...plant, dry_to: 'half' }, TODAY)).toBe(
    'Last watered yesterday. Water only if the top half of the soil is dry.',
  );
  expect(guidance(item(TODAY, 'today', { next, taskType: 'clean' }), plant, TODAY)).toBe(
    'Clean leaves, last done yesterday',
  );
});

it('says what was logged and what comes next', () => {
  const said = (task_type: 'water' | 'clean' | 'job', outcome: 'done' | 'still_wet' | 'skipped', next = '2026-12-30') => loggedWords('Ivy', { task_type, outcome }, next, TODAY); // prettier-ignore
  expect(said('water', 'done')).toBe('Ivy watered. Next check 30 Dec');
  expect(said('water', 'done', TODAY)).toBe('Ivy watered'); // logged for a day long ago
  expect(said('water', 'still_wet')).toBe('Ivy: check again in 2 days');
  expect(said('clean', 'skipped')).toBe('Ivy: clean leaves skipped');
  expect(said('job', 'done')).toBe('Ivy: job done');
});

it('asks about the soil under each photo', () => {
  expect(dryQuestion({ dry_to: 'top' })).toBe('Top 2–3 cm dry?');
  expect(dryQuestion({ dry_to: 'half' })).toBe('Top half dry?');
});

it('says what was logged for several plants', () => {
  expect(checkedWords(3, 'done')).toBe('3 plants watered');
  expect(checkedWords(1, 'still_wet')).toBe('1 plant: check again in 2 days');
});

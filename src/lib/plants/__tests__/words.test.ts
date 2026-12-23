import { expect, it } from '@jest/globals';
import type { CareItem } from '@core';
import { formatDay, soilCheck } from '../words';

const TODAY = '2026-12-30';
const check = (dueOn: string, status: 'overdue' | 'today' | 'soon') =>
  soilCheck(
    [{ kind: 'plan', plantId: 'ivy', planId: 'w', taskType: 'water', status, next: { dueOn, lastDoneOn: null, wetStreak: 0 } }] as CareItem[], // prettier-ignore
    'ivy',
    TODAY,
  );

it('words the next soil check', () => {
  expect(check('2026-12-30', 'today')?.text).toBe('Check soil today');
  expect(check('2026-12-31', 'soon')?.text).toBe('Check soil tomorrow');
  expect(check('2027-01-02', 'soon')?.text).toBe('Check soil 2 Jan 2027');
  expect(check('2026-12-29', 'overdue')).toEqual({ text: 'Check soil, 1 day late', late: true });
  expect(check('2026-12-23', 'overdue')?.text).toBe('Check soil, 7 days late');
  expect(check('2026-12-23', 'today')?.late).toBe(false); // nothing logged yet
  expect(soilCheck([], 'ivy', TODAY)).toBeNull();
});
it('shows the year only when it differs', () => {
  expect(formatDay('2026-12-23', TODAY)).toBe('23 Dec');
  expect(formatDay('2027-03-01', TODAY)).toBe('1 Mar 2027');
});

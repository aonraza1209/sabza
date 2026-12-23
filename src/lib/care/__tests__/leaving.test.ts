import { expect, test } from '@jest/globals';
import type { CareItem } from '@core';
import { keyOf, withLeaving, type Gone } from '../leaving';

const job = (jobId: string) => ({ kind: 'job', jobId, plantId: 'ivy', label: jobId }) as CareItem;
const gone = (id: string, at: number): Gone => ({ item: job(id), at, how: 'closing' });
const show = (rows: ReturnType<typeof withLeaving>) =>
  rows.map((r) => keyOf(r.item) + (r.leaving ? '*' : '')).join(' ');

test('a finished row keeps its place while it closes', () => {
  expect(show(withLeaving([job('a'), job('c')], [gone('b', 1)]))).toBe('a b* c');
  expect(show(withLeaving([job('c')], [gone('b', 1), gone('a', 0)]))).toBe('a* b* c');
});

test('the last row can close too', () => {
  expect(show(withLeaving([], [gone('a', 0)]))).toBe('a*');
});

test('undo puts the row back as it was, once', () => {
  expect(show(withLeaving([job('a'), job('b')], [gone('b', 1)]))).toBe('a b');
});

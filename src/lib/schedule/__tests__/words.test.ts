import { expect, it } from '@jest/globals';
import { everyWords, feedingWords, feedWords, monthsWords, type Feed } from '../words';

it('words intervals and months', () => {
  expect(monthsWords([])).toBe('');
  expect(monthsWords([10, 3, 4, 5])).toBe('March to May and October');
  expect(monthsWords([1, 2, 11, 12])).toBe('November to February');
  expect(everyWords(10, 7)).toBe('Every 10 days in winter, 7 in summer');
  expect(everyWords(1, 1)).toBe('Every day');
  expect(feedingWords({ strength: 25, days: 49, months: [3, 4, 5, 6, 7, 8] })).toBe(
    'Quarter strength, every 49 days, March to August',
  );
});

it('says what to mix and how much to give, with whatever is known', () => {
  const pot = { pot_width_cm: 15, has_drainage: true, condition: null };
  const feed: Feed = { strength: 25, feedMl: null, tip: '', fertiliser: { name: 'GreenGrow', dose: 5, unit: 'ml' } }; // prettier-ignore
  expect(feedWords(feed, pot)).toBe(
    'Mix 1.25 ml of GreenGrow into 1 litre of water. Give about 300 ml, on damp soil.',
  );
  expect(
    feedWords({ ...feed, tip: 'Go easy.' }, { ...pot, pot_width_cm: 25, condition: 'poor' }),
  ).toBe(
    // prettier-ignore
    'Mix 1.25 ml of GreenGrow into each litre of water. Give about 1.2 litres, on damp soil. Wait for new growth first. Go easy.',
  );
  expect(feedWords({ ...feed, feedMl: 200 }, pot)).toContain('about 200 ml');
  expect(feedWords({ ...feed, fertiliser: null }, { ...pot, pot_width_cm: null })).toBe(
    'Mix the feed with a quarter of the dose on its label. Give it on damp soil.',
  );
  expect(feedWords({ ...feed, strength: null }, pot)).toBe('');
});

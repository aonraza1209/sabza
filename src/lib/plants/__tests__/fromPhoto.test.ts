import { describe, expect, it } from '@jest/globals';
import type { Draft, Found } from '@core';
import { doubtWords, photoProblemWords, sureWords, unclearWords } from '../photoWords';
import { plantFromDraft } from '../saveDraft';

const needs = { best: 'medium', lowest: 'low', strongest: 'bright', tip: 'Turn it.' } as const;
const draft = (change: object = {}, plant: object = {}): Draft => ({
  plant: { name: 'Fern', species: 'Boston fern', location: '', light: null, pot_width_cm: null, has_drainage: null, dry_to: 'top', about: 'A fern.', safety: '', soil: '', pruning: '', ...plant }, // prettier-ignore
  water: { winterDays: 5, summerDays: 3 },
  repotDays: 365,
  feed: { days: 30, months: [4, 5], strength: 50, tip: '' },
  prune: { days: 90, months: [] },
  needs,
  ...change,
});

describe('plantFromDraft', () => {
  it('starts every task from today', () => {
    const [fields, water, changes] = plantFromDraft(draft(), 'feed-1', '2026-12-24');
    expect(fields).toMatchObject({ name: 'Fern', about: 'A fern.', light_best: 'medium', light_tip: 'Turn it.' }); // prettier-ignore
    expect(water).toEqual({ winterDays: 5, summerDays: 3 });
    expect(changes?.repot).toMatchObject({ summerDays: 365, startOn: '2027-12-24' });
    expect(changes?.fertilise).toMatchObject({
      winterDays: 30,
      startOn: '2027-01-23',
      activeMonths: [4, 5],
      feeding: { fertiliser_id: 'feed-1', feed_strength: 50, feed_tip: '' },
    });
  });
  it('leaves tasks out, and doesn’t store a type’s usual light', () => {
    const usual = { best: 'bright', lowest: 'low', strongest: 'bright', tip: 'Patterned leaves may lose colour in low light.' }; // prettier-ignore
    const [fields, , changes] = plantFromDraft(
      draft({ feed: null, prune: null, needs: usual }, { species: 'Golden pothos' }),
      null,
      '2026-12-24',
    );
    expect(changes).toMatchObject({ fertilise: null, prune: null });
    expect(fields).not.toHaveProperty('light_best');
  });
});

describe('the words', () => {
  const first = { common: 'A', scientific: 'A a', confidence: 'high', why: '', score: 0.823 } as const; // prettier-ignore
  const second = { ...first, common: 'B', confidence: null, score: null };
  const found = (change: Partial<Found> = {}): Found => ({ photo: 'clear', tip: '', check: 'agree', matches: [first, second], ...change }); // prettier-ignore

  it('say how sure each one is', () => {
    expect(sureWords(first)).toBe('Claude: fairly sure. Pl@ntNet: 82%');
    expect(sureWords(second)).toBe('Not named by Claude');
  });
  it('keep the doubt about a name in view', () => {
    const agreed = found();
    expect(doubtWords(agreed, agreed.matches[0]!)).toBe('');
    expect(doubtWords(agreed, agreed.matches[1]!)).toContain('no second check');
    expect(doubtWords(found({ check: 'differ' }), first)).toContain('disagreed');
    expect(doubtWords(agreed, null)).toBe('');
  });
  it('ask for a better photo', () => {
    expect(unclearWords(found({ photo: 'unclear', tip: 'Step closer.' }))).toMatch(
      /Step closer\.$/,
    );
    expect(unclearWords(found({ photo: 'no_plant' }))).toContain('no plant');
    expect(photoProblemWords('limit', new Date('2026-12-24T08:00:00Z'))).toContain(
      'from 1 January',
    );
  });
});

import { describe, expect, it } from '@jest/globals';
import {
  combineNames,
  draftForm,
  draftFrom,
  newPlantRequest,
  plantTypeOf,
  readPlan,
  readPlantNet,
  speciesName,
  type DraftInput,
} from '..';

const TODAY = '2026-12-24';
const named = (common: string, scientific: string, more: object = {}) => ({ common, scientific, synonyms: [], confidence: 'medium', why: 'Leaves.', ...more }); // prettier-ignore
const pothos = named('Golden pothos', 'Epipremnum aureum', { synonyms: ['Scindapsus aureus'] });
const heartleaf = named('Heartleaf philodendron', 'Philodendron hederaceum');
const clear = (...matches: object[]) => ({ photo: 'clear', tip: '', matches });
const guess = (scientific: string, score: number) => ({ scientific, common: 'Name', score });

describe('readPlantNet', () => {
  const result = (name: string, score: number, commonNames?: string[]) => ({
    score,
    species: { scientificNameWithoutAuthor: name, ...(commonNames ? { commonNames } : {}) },
  });
  it('reads the names, best first, without the noise', () => {
    const reply = { bestMatch: 'x', results: [result('A a', 0.2), result('B b', 0.7, ['Bee']), result('C c', 0.02)] }; // prettier-ignore
    expect(readPlantNet(reply)).toEqual([
      { scientific: 'B b', common: 'Bee', score: 0.7 },
      { scientific: 'A a', common: '', score: 0.2 },
    ]);
  });
  it('refuses anything else', () => {
    expect(readPlantNet({ message: 'Species not found' })).toBeNull();
  });
});

describe('combineNames', () => {
  it('says when both think it is the same plant', () => {
    const found = combineNames(clear(pothos, heartleaf), [guess('Epipremnum aureum', 0.8)])!;
    expect(found.check).toBe('agree');
    expect(found.matches.map((m) => m.score)).toEqual([0.8, null]);
  });

  it.each([
    'Scindapsus aureus',
    'Epipremnum aureum (Linden & André) G.S.Bunting',
    'EPIPREMNUM AUREUM',
  ])('knows %s as the same plant', (name) =>
    expect(combineNames(clear(pothos), [guess(name, 0.5)])?.check).toBe('agree'),
  );

  it('says when they disagree, and always shows the other name', () => {
    const other = named('Satin pothos', 'Scindapsus pictus');
    const found = combineNames(clear(pothos, other, named('X', 'X y')), [
      guess('Philodendron hederaceum', 0.6),
    ])!;
    expect(found.check).toBe('differ');
    expect(found.matches.map((m) => m.scientific)).toEqual(['Epipremnum aureum', 'Philodendron hederaceum', 'Scindapsus pictus']); // prettier-ignore
    expect(found.matches[1]).toMatchObject({ confidence: null, score: 0.6 });
  });

  it('also disagrees when its first choice is only the second name', () => {
    const found = combineNames(clear(pothos, heartleaf), [guess('Philodendron hederaceum', 0.6)])!;
    expect(found.check).toBe('differ');
    expect(found.matches).toHaveLength(2);
  });

  it('goes on without the second check', () => {
    expect(combineNames(clear(pothos), null)?.check).toBe('unchecked');
    expect(combineNames(clear(pothos), [])?.check).toBe('unchecked');
  });

  it('asks for a better photo, whatever Pl@ntNet says', () => {
    const blurred = { photo: 'unclear', tip: 'Step closer.', matches: [pothos] };
    const found = combineNames(blurred, [guess('Epipremnum aureum', 0.3)]);
    expect(found).toMatchObject({ photo: 'unclear', tip: 'Step closer.', matches: [] });
    expect(combineNames(clear(), null)).toMatchObject({ photo: 'unclear', matches: [] });
  });

  it('refuses a reply of another shape', () => {
    expect(combineNames('A pothos', null)).toBeNull();
    expect(combineNames(clear({ common: 'Pothos' }), null)).toBeNull();
  });
});

const plan = {
  known: true,
  about: 'An easy climber.',
  safety: 'Harmful if eaten.',
  water: { summer_days: 7, winter_days: 12, dry_to: 'half' },
  soil: 'An airy mix.',
  repot_days: 700,
  feed: { product: 'Balanced feed', strength: '100', days: 14, months: [5, 4, 4], tip: 'Go easy.' },
  prune: { days: 90, months: [] },
  pruning: 'Cut long stems.',
  light: { best: 'medium', lowest: 'low', strongest: 'bright', tip: 'Turn it.' },
};

describe('readPlan', () => {
  it('tidies what is a little off', () => {
    const read = readPlan({
      ...plan,
      about: 'a'.repeat(2000),
      water: { summer_days: 0, winter_days: 400, dry_to: 'top' },
      repot_days: 1095,
      feed: { ...plan.feed, months: [13] },
      prune: { days: 30, months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
      light: { ...plan.light, lowest: 'direct' },
    })!;
    expect(read.about).toHaveLength(1000);
    expect(read.water).toMatchObject({ summer_days: 1, winter_days: 90 });
    expect(read.repot_days).toBe(730);
    expect(read.feed?.months).toEqual([3, 4, 5, 6, 7, 8]); // never "all year" by mistake
    expect(read.prune?.months).toEqual([]);
    expect(read.light).toBeNull();
    expect(readPlan(plan)?.feed?.months).toEqual([4, 5]);
  });
  it('refuses a plan without its parts', () => {
    expect(readPlan({ ...plan, water: null })).toBeNull();
    expect(readPlan({ ...plan, about: ' ' })).toBeNull();
    expect(readPlan({ ...plan, known: false, about: '' })?.known).toBe(false);
  });
});

describe('the draft', () => {
  const draft = (species: string, change: Partial<DraftInput> = {}, from: object = plan) =>
    draftForm(TODAY).safeParse({ ...draftFrom(readPlan(from)!, species, 'low'), ...change });

  it('can be saved as it comes', () => {
    expect(draft('Prayer plant (Maranta leuconeura)').data).toMatchObject({
      plant: { name: 'Prayer plant', species: 'Prayer plant (Maranta leuconeura)', light: 'low', dry_to: 'half', about: 'An easy climber.' }, // prettier-ignore
      water: { winterDays: 12, summerDays: 7 },
      repotDays: 700,
      feed: { days: 14, months: [4, 5], strength: 100, tip: 'Go easy.' },
      prune: { days: 90, months: [] },
      needs: plan.light,
    });
  });

  it('uses Sabza’s own feeding and light tables for the types it knows', () => {
    const { feed, needs } = draft('Peace lily (Spathiphyllum wallisii)').data!;
    expect(feed).toMatchObject({ strength: 25, days: 49, months: [3, 4, 5, 6, 7, 8] });
    expect(needs).toMatchObject({ best: 'bright', strongest: 'bright' });
    expect(draft('Peace lily', {}, { ...plan, feed: null }).data!.feed).not.toBeNull();
  });

  it('leaves out feeding and pruning when there is none', () => {
    const { feed, prune } = draft('Venus flytrap', {}, { ...plan, feed: null, prune: null }).data!;
    expect([feed, prune]).toEqual([null, null]);
    // What is hidden isn't checked.
    expect(draft('Venus flytrap', { feeds: 'no', feedDays: '', feedMonths: [] }).success).toBe(
      true,
    );
  });

  it('names what needs fixing', () => {
    const paths = (change: Partial<DraftInput>) =>
      draft('Fern', change).error?.issues.map((i) => i.path[0]);
    expect(paths({ name: ' ', winterDays: '91' })).toEqual(['name', 'winterDays']);
    expect(paths({ feedDays: '0', feedMonths: [], pruneDays: 'x' })).toEqual(['feedDays', 'feedMonths', 'pruneDays']); // prettier-ignore
    expect(paths({ lowest: 'direct' })).toContain('lowest');
  });
});

it('puts both names in the type, when they fit', () => {
  expect(speciesName({ common: 'Golden pothos', scientific: 'Epipremnum aureum' })).toBe('Golden pothos (Epipremnum aureum)'); // prettier-ignore
  expect(speciesName({ common: 'Monstera deliciosa', scientific: 'Monstera deliciosa' })).toBe('Monstera deliciosa'); // prettier-ignore
  expect(speciesName({ common: 'c'.repeat(60), scientific: 'A b' })).toHaveLength(60);
});

it('isn’t fooled by plants that share a usual name', () => {
  expect(plantTypeOf('Money tree (Pachira aquatica)')).toBe('money_tree');
  expect(plantTypeOf('Money tree (Crassula ovata)')).toBeNull();
  expect(plantTypeOf('Satin pothos (Scindapsus pictus)')).toBeNull();
  expect(plantTypeOf('American rubber plant (Peperomia obtusifolia)')).toBeNull();
});

it('takes only a JPEG as the photo', () => {
  const id = '11111111-1111-1111-1111-111111111111';
  const ok = (photo: string) => newPlantRequest.safeParse({ step: 'identify', id, orgId: id, photo }).success; // prettier-ignore
  expect(ok('/9j/2Q==')).toBe(true);
  expect(ok('iVBORw0KGgo=')).toBe(false);
  expect(ok('/9j/<script>')).toBe(false);
});

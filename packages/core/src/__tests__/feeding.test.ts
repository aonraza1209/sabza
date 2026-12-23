import { describe, expect, it } from '@jest/globals';
import { feedAmount, feedingPlanFor, mixPerLitre } from '../feeding';
import { defaultPlans } from '../household';
import { nextCare, type CareEvent, type CarePlan } from '../care';
import { feedForm, fertiliserForm, planForm } from '../schedule';

describe('the starting plan for a type', () => {
  it.each([
    ['English ivy', 50, 30, [3, 4, 5, 10]],
    ['Peace lily', 25, 49, [3, 4, 5, 6, 7, 8]],
    ['Golden pothos', 50, 60, [3, 4, 5, 6, 7, 8]],
    ['Money tree (Pachira)', 50, 30, [3, 4, 5, 6, 7, 8]],
    ['Rubber plant (Ficus elastica)', 50, 30, [3, 4, 5, 6, 7, 8]],
  ])('%s', (type, strength, days, months) =>
    expect(feedingPlanFor(type)).toMatchObject({ strength, days, months }),
  );
  it('isn’t fooled by names that only look alike', () => {
    expect(feedingPlanFor("Devil's ivy")?.days).toBe(60); // a pothos
    for (const type of ['', 'Baby rubber plant', 'Swedish ivy', 'Chinese money plant', 'Fern'])
      expect(feedingPlanFor(type)).toBeNull();
  });
  it('is used for a new plant, and a cautious one when the type isn’t known', () => {
    const feed = (species?: string) =>
      defaultPlans('2026-12-23', undefined, species).find((p) => p.taskType === 'fertilise');
    expect(feed('Peace lily')).toMatchObject({ summerDays: 49, winterDays: 49, feeding: { strength: 25 } }); // prettier-ignore
    expect(feed()).toMatchObject({ summerDays: 30, feeding: { strength: 50 } });
  });
});

describe('how much', () => {
  it('mixes the label’s dose times the strength', () => {
    expect([2, 5, 10].map((dose) => mixPerLitre(dose, 50))).toEqual([1, 2.5, 5]);
    expect([2, 5, 10].map((dose) => mixPerLitre(dose, 25))).toEqual([0.5, 1.25, 2.5]);
  });
  it('gives about 15% of the pot’s volume', () => {
    expect([12, 15, 20, 25].map((cm) => feedAmount(cm, true))).toEqual([150, 300, 650, 1200]);
    expect(feedAmount(8, null)).toBe(40);
    expect(feedAmount(30, null)).toBe(2100);
    const all = Array.from({ length: 60 }, (_, i) => feedAmount(5 + i, null)!);
    expect(all).toEqual([...all].sort((a, b) => a - b)); // a wider pot never gets less
  });
  it('gives half without a drainage hole, and nothing definite without a width', () => {
    expect(feedAmount(15, false)).toBe(150);
    expect(feedAmount(null, true)).toBeNull();
  });
});

it('skips the ivy’s summer, and still waits six weeks after a repot', () => {
  const ivy = feedingPlanFor('English ivy')!;
  const plan: CarePlan = { id: 'f', taskType: 'fertilise', summerDays: ivy.days, winterDays: ivy.days, startOn: '2027-03-01', activeMonths: ivy.months }; // prettier-ignore
  const done = (taskType: 'fertilise' | 'repot', doneOn: string): CareEvent => ({ carePlanId: taskType === 'fertilise' ? 'f' : null, taskType, outcome: 'done', doneOn, createdAt: '' }); // prettier-ignore
  expect(nextCare(plan, [done('fertilise', '2027-05-10')]).dueOn).toBe('2027-10-01');
  expect(nextCare(plan, [done('repot', '2026-12-22')]).dueOn).toBe('2027-03-01');
  expect(nextCare(plan, [done('repot', '2027-02-20')]).dueOn).toBe('2027-04-03');
});

describe('the editor’s fields', () => {
  const plan = { label: '', winterDays: '30', summerDays: '14', months: [10, 3], startOn: '2027-03-01' }; // prettier-ignore
  it('reads a plan', () => {
    expect(planForm('clean').parse(plan)).toEqual({ label: null, winterDays: 30, summerDays: 14, months: [3, 10], startOn: '2027-03-01' }); // prettier-ignore
    const year = Array.from({ length: 12 }, (_, i) => i + 1);
    expect(planForm('clean').parse({ ...plan, months: year }).months).toEqual([]); // all year
  });
  it('refuses what makes no sense', () => {
    expect(planForm('custom').safeParse(plan).success).toBe(false); // no name
    expect(planForm('clean').safeParse({ ...plan, months: [] }).success).toBe(false);
    expect(planForm('clean').safeParse({ ...plan, winterDays: '0' }).success).toBe(false);
    expect(planForm('clean').safeParse({ ...plan, winterDays: '200' }).success).toBe(true);
    expect(planForm('water').safeParse({ ...plan, winterDays: '200' }).success).toBe(false);
  });
  it('reads doses with a comma or a point, and leaves empty ones unset', () => {
    const dose = (v: string) => fertiliserForm.safeParse({ name: 'Feed', dose: v, unit: 'ml' }).data?.dose; // prettier-ignore
    expect(dose('2,5')).toBe(2.5);
    expect(dose('0.75')).toBe(0.75);
    expect(dose('')).toBeNull();
    for (const bad of ['0', '101', '2.555', 'half']) expect(dose(bad)).toBeUndefined();
    expect(feedForm.parse({ strength: '', feedMl: '', tip: ' ' })).toEqual({ strength: null, feedMl: null, tip: '' }); // prettier-ignore
  });
});

import { describe, expect, it } from '@jest/globals';
import {
  dueStatus,
  nextCare,
  suggestLongerInterval,
  type CareEvent,
  type CarePlan,
  type Outcome,
} from '../care';

const water: CarePlan = {
  id: 'w',
  taskType: 'water',
  summerDays: 7,
  winterDays: 10,
  startOn: '2026-12-23',
  activeMonths: [],
};
const feed: CarePlan = {
  id: 'f',
  taskType: 'fertilise',
  summerDays: 30,
  winterDays: 30,
  startOn: '2027-03-01',
  activeMonths: [3, 4, 5, 6, 7, 8, 9, 10],
};
let n = 0;
const ev = (plan: CarePlan, doneOn: string, outcome: Outcome = 'done'): CareEvent => ({
  carePlanId: plan.id,
  taskType: plan.taskType,
  outcome,
  doneOn,
  createdAt: `${doneOn}T08:00:${String(n++ % 60).padStart(2, '0')}Z`,
});
const repot = (doneOn: string): CareEvent => ({
  carePlanId: 'r',
  taskType: 'repot',
  outcome: 'done',
  doneOn,
  createdAt: `${doneOn}T09:00:00Z`,
});

describe('watering', () => {
  it('uses the start date until something is logged', () =>
    expect(nextCare(water, [])).toEqual({ dueOn: '2026-12-23', lastDoneOn: null, wetStreak: 0 }));
  it('uses the winter interval in winter and the summer one in summer', () => {
    expect(nextCare(water, [ev(water, '2026-12-23')]).dueOn).toBe('2027-01-02');
    expect(nextCare(water, [ev(water, '2027-04-30')]).dueOn).toBe('2027-05-10');
    expect(nextCare(water, [ev(water, '2027-05-01')]).dueOn).toBe('2027-05-08');
  });
  it('counts a late watering from the day it was done', () =>
    expect(nextCare(water, [ev(water, '2026-12-23'), ev(water, '2027-01-06')]).dueOn).toBe(
      '2027-01-16',
    ));
  it('rechecks wet soil in two days without counting it as watering', () => {
    const next = nextCare(water, [ev(water, '2026-12-23'), ev(water, '2027-01-02', 'still_wet')]);
    expect(next).toEqual({ dueOn: '2027-01-04', lastDoneOn: '2026-12-23', wetStreak: 1 });
  });
  it('lets the later entry on the same day win', () => {
    const log = [ev(water, '2027-01-02', 'still_wet'), ev(water, '2027-01-02')];
    expect(nextCare(water, log).dueOn).toBe('2027-01-12');
    expect(nextCare(water, [...log].reverse()).dueOn).toBe('2027-01-12');
  });
  it('recalculates when an entry is deleted', () => {
    const first = ev(water, '2026-12-23');
    expect(nextCare(water, [first, ev(water, '2027-01-02')]).dueOn).toBe('2027-01-12');
    expect(nextCare(water, [first]).dueOn).toBe('2027-01-02');
  });
  it('suggests a longer interval only after three wet checks in a row', () => {
    const wet = ['2027-01-02', '2027-01-04', '2027-01-06'].map((d) => ev(water, d, 'still_wet'));
    const today = '2027-01-06';
    expect(suggestLongerInterval(water, nextCare(water, wet.slice(0, 2)), today)).toBeNull();
    expect(suggestLongerInterval(water, nextCare(water, wet), today)).toEqual({
      season: 'winter',
      days: 13,
    });
    const dried = [...wet, ev(water, '2027-01-08')];
    expect(suggestLongerInterval(water, nextCare(water, dried), '2027-01-08')).toBeNull();
  });
});

describe('fertiliser', () => {
  it('waits for the feeding months', () => {
    expect(nextCare(feed, [ev(feed, '2027-10-15')]).dueOn).toBe('2028-03-01');
    expect(nextCare(feed, [ev(feed, '2027-09-10')]).dueOn).toBe('2027-10-10');
  });
  it('pauses for 42 days after a repot, logged or recorded', () => {
    expect(nextCare(feed, [repot('2027-02-20')]).dueOn).toBe('2027-04-03');
    expect(nextCare(feed, [], '2027-02-20').dueOn).toBe('2027-04-03');
    expect(nextCare(feed, [repot('2027-02-20')], '2027-03-01').dueOn).toBe('2027-04-12');
  });
  it('stays in the feeding months when the pause ends in winter', () =>
    expect(nextCare(feed, [ev(feed, '2027-09-20'), repot('2027-10-01')]).dueOn).toBe('2028-03-01'));
});

describe('other tasks', () => {
  const pest: CarePlan = {
    ...water,
    id: 'p',
    taskType: 'pest_check',
    summerDays: 14,
    winterDays: 14,
    boost: { days: 7, until: '2027-01-23' },
  };
  it('uses the shorter interval until the boost ends', () => {
    expect(nextCare(pest, [ev(pest, '2027-01-16')]).dueOn).toBe('2027-01-23');
    expect(nextCare(pest, [ev(pest, '2027-01-23')]).dueOn).toBe('2027-02-06');
  });
  it('moves a skipped task on without counting it as care', () =>
    expect(nextCare(pest, [ev(pest, '2027-02-01', 'skipped')])).toMatchObject({
      dueOn: '2027-02-15',
      lastDoneOn: null,
    }));
  it('ignores entries for other tasks', () =>
    expect(nextCare(pest, [ev(water, '2027-01-16')]).dueOn).toBe('2026-12-23'));
});

it('labels due dates', () => {
  const s = (d: string) => dueStatus(d, '2026-12-23');
  expect([s('2026-12-22'), s('2026-12-23'), s('2026-12-30'), s('2026-12-31')]).toEqual([
    'overdue',
    'today',
    'soon',
    'later',
  ]);
});

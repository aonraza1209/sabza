import { describe, expect, it } from '@jest/globals';
import { careItems, comingCare, otherCare, todaysCare, type PlanInput } from '../index';

const today = '2026-12-23';
const plan = (id: string, change: Partial<PlanInput> = {}): PlanInput => ({
  id,
  plantId: 'ivy',
  taskType: 'water',
  summerDays: 5,
  winterDays: 7,
  startOn: today,
  activeMonths: [],
  ...change,
});
const plant = (id: string) => ({ id, repottedOn: null, archived: false });

describe('todaysCare', () => {
  const items = careItems(
    {
      plants: [plant('ivy'), plant('lily')],
      plans: [
        plan('lily-water', { plantId: 'lily' }),
        plan('ivy-water'),
        plan('ivy-pest', { taskType: 'pest_check', startOn: '2026-12-21' }),
        plan('ivy-clean', { taskType: 'clean', startOn: '2026-12-30' }),
        plan('ivy-prune', { taskType: 'prune', startOn: '2026-12-31' }),
      ],
      jobs: [{ id: 'job', plantId: 'ivy', label: 'Tidy' }],
      events: [],
    },
    today,
  );
  const ids = (list: readonly { kind: string }[]) =>
    list.map((i) => ('planId' in i ? i.planId : 'jobId' in i ? i.jobId : ''));
  const day = todaysCare(items, ['ivy', 'lily']);

  it('keeps soil checks apart from other jobs, in plant order', () => {
    expect(ids(day.water)).toEqual(['ivy-water', 'lily-water']);
    expect(ids(day.other)).toEqual(['ivy-pest', 'job']);
    expect(ids(day.checks)).toEqual(['ivy-water', 'lily-water']);
  });
  it('looks a week ahead', () => expect(ids(day.soon)).toEqual(['ivy-clean']));
  it('counts late tasks, but not a plant that has never been watered', () =>
    expect(day.late).toBe(1));
});

describe('otherCare', () => {
  it('groups plants by task and date, soonest first, without watering or jobs', () => {
    const items = careItems(
      {
        plants: [plant('ivy'), plant('lily')],
        plans: [
          plan('ivy-water'),
          plan('lily-clean', { plantId: 'lily', taskType: 'clean', startOn: '2027-01-15' }),
          plan('ivy-clean', { taskType: 'clean', startOn: '2027-01-15' }),
          plan('ivy-turn', { taskType: 'custom', label: 'Turn the pot', startOn: '2027-01-15' }),
          plan('ivy-mist', { taskType: 'custom', label: 'Mist', startOn: '2027-01-15' }),
          plan('ivy-repot', { taskType: 'repot', startOn: '2027-12-01' }),
          plan('lily-pest', { plantId: 'lily', taskType: 'pest_check', startOn: '2026-12-20' }),
        ],
        jobs: [{ id: 'job', plantId: 'ivy', label: 'Tidy' }],
        events: [],
      },
      today,
    );
    expect(
      otherCare(items, ['ivy', 'lily']).map((g) => [
        g.item.next.dueOn,
        g.item.label ?? g.item.taskType,
        ...g.plantIds,
      ]),
    ).toEqual([
      ['2026-12-20', 'pest_check', 'lily'],
      ['2027-01-15', 'clean', 'ivy', 'lily'],
      ['2027-01-15', 'Mist', 'ivy'],
      ['2027-01-15', 'Turn the pot', 'ivy'],
      ['2027-12-01', 'repot', 'ivy'],
    ]);
  });
});

describe('comingCare', () => {
  const logged = { lastDoneOn: '2026-12-20', wetStreak: 0 };
  it('repeats at the interval of the season', () => {
    const next = { ...logged, dueOn: '2027-04-20' };
    expect(comingCare(plan('w'), next, '2027-04-20', 20)).toEqual([
      { on: '2027-04-20', estimate: false },
      { on: '2027-04-27', estimate: true },
      { on: '2027-05-04', estimate: true },
      { on: '2027-05-09', estimate: true },
    ]);
  });
  it('shows late care today, and stops before the last day', () =>
    expect(comingCare(plan('w'), { ...logged, dueOn: '2026-12-20' }, today, 7)).toEqual([
      { on: today, estimate: false },
    ]));
  it('is an estimate until something is logged', () =>
    expect(
      comingCare(plan('w'), { dueOn: today, lastDoneOn: null, wetStreak: 0 }, today, 1),
    ).toEqual([{ on: today, estimate: true }]));
  it('keeps to the active months', () => {
    const feed = plan('f', { taskType: 'fertilise', winterDays: 30, summerDays: 30, activeMonths: [3, 10] }); // prettier-ignore
    const next = { ...logged, dueOn: '2027-10-20' };
    expect(comingCare(feed, next, '2027-10-20', 150).map((d) => d.on)).toEqual([
      '2027-10-20',
      '2028-03-01',
    ]);
  });
});

import { describe, expect, it } from '@jest/globals';
import { careItems, defaultPlans, type EventInput, type Household } from '../household';

const today = '2026-12-23';
const water = {
  id: 'w1',
  plantId: 'p1',
  taskType: 'water' as const,
  summerDays: 7,
  winterDays: 10,
  startOn: '2026-12-01',
  activeMonths: [],
};
const event = (e: Partial<EventInput>): EventInput => ({
  plantId: 'p1',
  carePlanId: 'w1',
  jobId: null,
  taskType: 'water',
  outcome: 'done',
  doneOn: today,
  createdAt: '',
  ...e,
});
const home = (h: Partial<Household> = {}): Household => ({
  plants: [{ id: 'p1', repottedOn: null, archived: false }],
  plans: [water],
  jobs: [],
  events: [],
  ...h,
});

describe('careItems', () => {
  it('asks for a soil check today when nothing is logged, not overdue', () =>
    expect(careItems(home(), today)).toMatchObject([{ planId: 'w1', status: 'today' }]));

  it('marks a missed check as overdue', () =>
    expect(careItems(home({ events: [event({ doneOn: '2026-12-10' })] }), today)).toMatchObject([
      { status: 'overdue', next: { dueOn: '2026-12-20' } },
    ]));

  it('leaves out archived plants, and plans whose plant is gone', () => {
    const plants = [{ id: 'p1', repottedOn: null, archived: true }];
    const jobs = [{ id: 'j1', plantId: 'p1', label: 'Tidy' }];
    expect(careItems(home({ plants, jobs }), today)).toEqual([]);
    expect(careItems(home({ plants: [] }), today)).toEqual([]);
  });

  it('lists a job until it is done', () => {
    const jobs = [{ id: 'j1', plantId: 'p1', label: 'Remove the yellow leaf' }];
    const open = careItems(home({ plans: [], jobs }), today);
    expect(open).toEqual([
      { kind: 'job', plantId: 'p1', jobId: 'j1', label: 'Remove the yellow leaf' },
    ]);
    const done = [event({ taskType: 'job', carePlanId: null, jobId: 'j1' })];
    expect(careItems(home({ plans: [], jobs, events: done }), today)).toEqual([]);
  });

  it('puts the soonest first', () => {
    const later = { ...water, id: 'w2', taskType: 'prune' as const, startOn: '2027-01-05' };
    const items = careItems(home({ plans: [later, water] }), today);
    expect(items.map((i) => i.kind === 'plan' && i.planId)).toEqual(['w1', 'w2']);
  });
});

it('gives a new plant a full schedule, starting with a soil check', () => {
  const plans = defaultPlans(today, { summerDays: 5, winterDays: 7 });
  expect(plans.map((p) => p.taskType)).toEqual(['water', 'fertilise', 'clean', 'pest_check', 'prune', 'repot']); // prettier-ignore
  expect(plans[0]).toMatchObject({ summerDays: 5, winterDays: 7, startOn: today });
  expect(plans[1]?.activeMonths).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
});

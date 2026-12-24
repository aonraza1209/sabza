import { describe, expect, it } from '@jest/globals';
import {
  byDay,
  careForm,
  careItems,
  newCare,
  readTrackerLog,
  type CareFormInput,
  type EventInput,
  type TrackerRow,
} from '../index';

const today = '2026-12-30';
const typed: CareFormInput = {
  plantId: 'ivy',
  taskType: 'water',
  outcome: 'done',
  done_on: today,
  amount_ml: ' 250 ',
  notes: ' From below ',
};
const wrong = (change: Partial<CareFormInput>) =>
  careForm(today)
    .safeParse({ ...typed, ...change })
    .error?.issues.map((i) => i.path[0]);

describe('log care form', () => {
  it('turns what was typed into what is saved', () => {
    expect(careForm(today).parse(typed)).toMatchObject({ amount_ml: 250, notes: 'From below' });
    expect(careForm(today).parse({ ...typed, amount_ml: '' }).amount_ml).toBeNull();
  });
  it('refuses what the database would refuse, and days to come', () => {
    expect(wrong({ plantId: '' })).toEqual(['plantId']);
    for (const amount_ml of ['0', '-1', '1.5', '20001', 'a cup'])
      expect(wrong({ amount_ml })).toEqual(['amount_ml']);
    expect(wrong({ done_on: '2026-12-31' })).toEqual(['done_on']);
    expect(wrong({ done_on: '' })).toEqual(['done_on']);
    expect(wrong({ taskType: 'clean', outcome: 'still_wet' })).toEqual(['outcome']);
    expect(wrong({ notes: 'x'.repeat(501) })).toEqual(['notes']);
  });
});

const HEAD = 'date,plant,task,result,ml,note\n';
const rows = (body: string) => readTrackerLog(HEAD + body, today)!.rows;

describe('reading the tracker’s log', () => {
  it('reads commas, quotes, new lines and the spreadsheet guard', () => {
    const log = readTrackerLog(
      `${HEAD}2026-12-29,"Pot, large",Water,done,250,"Said ""dry""\nand light"\r\n2026-12-28,Ivy,Water,wet,,'-5 leaves\n`,
      today,
    );
    expect(log).toEqual({
      unreadable: 0,
      rows: [
        { day: '2026-12-29', plant: 'Pot, large', task: 'Water', outcome: 'done', amountMl: 250, note: 'Said "dry"\nand light' }, // prettier-ignore
        { day: '2026-12-28', plant: 'Ivy', task: 'Water', outcome: 'still_wet', amountMl: null, note: '-5 leaves' }, // prettier-ignore
      ],
    });
  });
  it('counts lines that make no sense', () => {
    const lines = [
      '2026-12-31,Ivy,Water,done,,', // tomorrow
      '29/12/2026,Ivy,Water,done,,',
      '2026-12-29,Ivy,Prune,wet,,',
      '2026-12-29,Ivy,Water,constructor,,',
      '2026-12-29,Ivy,Water,done,lots,',
      '2026-12-29,Ivy',
    ];
    expect(readTrackerLog(HEAD + lines.join('\n'), today)).toEqual({ rows: [], unreadable: 6 });
  });
  it('refuses anything else', () => {
    expect(readTrackerLog('', today)).toBeNull();
    expect(readTrackerLog('{"sabza":1}', today)).toBeNull();
    expect(readTrackerLog(HEAD, today)).toEqual({ rows: [], unreadable: 0 });
  });
});

describe('fitting the log to the household', () => {
  const home = {
    plants: [
      { id: 'ivy', name: 'Curly ivy' },
      { id: 'lily', name: 'Peace lily' },
    ],
    jobs: [{ id: 'job', plantId: 'ivy', label: 'Check for mites' }],
    events: [] as EventInput[],
  };
  const asEvents = (log: readonly TrackerRow[]): EventInput[] =>
    newCare(log, home).entries.map((e) => ({
      plantId: e.plantId,
      carePlanId: e.taskType === 'water' ? 'w' : null,
      jobId: e.jobId ?? null,
      taskType: e.taskType ?? 'job',
      outcome: e.outcome,
      doneOn: e.done_on,
      createdAt: e.logged_at,
    }));
  const log = rows(
    [
      '2026-12-29,curly IVY,Repot or refresh soil,done,,',
      '2026-12-28,Curly ivy,Water,done,200,',
      '2026-12-28,Curly ivy,Water,wet,,',
      '2026-12-27,Curly ivy,Check for mites,done,,None found',
      '2026-12-26,Peace lily,Other care,done,,Turned it',
      '2026-12-26,Peace lily,Wipe the pot,done,,',
      '2026-12-25,Gone fern,Water,done,,',
      '2026-12-25,,Water,done,,',
    ].join('\n'),
  );

  it('matches plants, tasks and jobs by name, oldest first', () => {
    const { entries, here, missing } = newCare(log, home);
    expect(here).toBe(0);
    expect(missing).toEqual(['A removed plant', 'Gone fern']);
    expect(entries).toMatchObject([
      { plantId: 'lily', taskType: 'custom', notes: 'Wipe the pot' },
      { plantId: 'lily', taskType: 'custom', notes: 'Turned it' },
      { plantId: 'ivy', jobId: 'job', notes: 'None found' },
      { plantId: 'ivy', taskType: 'water', outcome: 'still_wet' },
      { plantId: 'ivy', taskType: 'water', outcome: 'done', amount_ml: 200 },
      { plantId: 'ivy', taskType: 'repot' },
    ]);
  });

  it('keeps the order within a day, before anything logged here that day', () => {
    const at = newCare(log, home).entries.map((e) => e.logged_at);
    expect([...at].sort()).toEqual(at);
    expect(at[4]! < '2026-12-27T20:00:00.000Z').toBe(true); // midnight on 28 Dec in Dubai
    const plans = [{ id: 'w', plantId: 'ivy', taskType: 'water' as const, summerDays: 5, winterDays: 7, startOn: today, activeMonths: [] }]; // prettier-ignore
    const plants = [{ id: 'ivy', repottedOn: null, archived: false }];
    const care = careItems({ plants, plans, jobs: home.jobs, events: asEvents(log) }, today);
    expect(care).toMatchObject([{ next: { dueOn: '2027-01-04', wetStreak: 0 } }]); // and no job left
  });

  it('adds only what is new the second time', () => {
    const events = asEvents(log);
    expect(newCare(log, { ...home, events })).toMatchObject({ entries: [], here: 6 });
    const more = [...rows('2026-12-30,Peace lily,Water,done,,\n2026-12-28,Curly ivy,Water,done,,'), ...log]; // prettier-ignore
    const again = newCare(more, { ...home, events });
    expect(again.here).toBe(6);
    expect(again.entries.map((e) => [e.plantId, e.done_on])).toEqual([
      ['ivy', '2026-12-28'], // a second watering that day
      ['lily', '2026-12-30'],
    ]);
  });
});

it('groups a log by day, in the order it comes', () => {
  const on = (id: string, done_on: string) => ({ id, done_on });
  const log = [on('c', '2026-12-23'), on('b', '2026-12-23'), on('a', '2026-12-20')];
  expect(byDay(log).map((d) => [d.day, d.entries.map((e) => e.id)])).toEqual([
    ['2026-12-23', ['c', 'b']],
    ['2026-12-20', ['a']],
  ]);
  expect(byDay([])).toEqual([]);
});

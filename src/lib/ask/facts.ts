// What Sabza knows about a plant, as text for the AI. The most useful facts come first.
import { MAX_FACTS, seasonOf, type CareItem } from '@core';
import { dueWords, entryWords, TASK_NAMES, waterRule } from '@/lib/care/words';
import type { AnsweredQuestion } from '@/lib/data/household';
import type { CareEventRow, CarePlanRow, FertiliserRow, PlantJobRow, PlantRow } from '@/lib/data/rows'; // prettier-ignore
import { LIGHT_NAMES, needsOf, needsWords } from '@/lib/plants/light';
import { everyWords, feedOf, feedWords } from '@/lib/schedule/words';

const LOG_ENTRIES = 25;
const EARLIER_QUESTIONS = 2;

export interface PlantFacts {
  plant: PlantRow;
  plans: readonly CarePlanRow[];
  fertilisers: readonly FertiliserRow[];
  jobs: readonly PlantJobRow[];
  care: readonly CareItem[];
  /** Newest first, with the person's own name for the task or job. */
  log: readonly { entry: CareEventRow; ownName: string | null }[];
  /** Newest first. */
  earlier: readonly Pick<AnsweredQuestion, 'question' | 'answer' | 'created_at'>[];
}

export function factsAbout(facts: PlantFacts, today: string): string {
  const { plant, plans, fertilisers, jobs, care, log, earlier } = facts;
  const needs = needsOf(plant);
  const line = (label: string, value: string | false | null | undefined) =>
    value ? [`${label}: ${value}`] : [];
  const due = (plan: CarePlanRow) => {
    const item = care.find((i) => i.kind === 'plan' && i.planId === plan.id);
    return item?.kind === 'plan' ? `, next: ${dueWords(item, today)} (${item.next.dueOn})` : '';
  };
  const list = (title: string, lines: string[]) => (lines.length ? ['', title, ...lines] : []);

  return [
    `Today: ${today} (${seasonOf(today)} schedule)`,
    `Name: ${plant.name}`,
    ...line('Type', plant.species || 'not known'),
    ...line('Pot', plant.pot),
    ...line('Pot width', plant.pot_width_cm ? `${plant.pot_width_cm} cm` : null),
    ...line('Drainage holes', plant.has_drainage == null ? 'not checked' : plant.has_drainage ? 'yes' : 'no'), // prettier-ignore
    ...line('Place', plant.location),
    ...line('Light where it stands', plant.light && LIGHT_NAMES[plant.light]),
    ...line('Light it needs', needs && needsWords(needs).map(([a, b]) => `${a}: ${b}`).join('; ')), // prettier-ignore
    ...line('Condition', plant.condition && `${plant.condition}${plant.condition_on ? `, noted on ${plant.condition_on}` : ''}`), // prettier-ignore
    ...line('Watering rule', waterRule(plant)),
    ...line('Repotted before the log began', plant.repotted_on),
    ...line('Notes', plant.notes),
    ...line('Soil and repotting', plant.soil),
    ...line('Pruning', plant.pruning),
    ...list(
      'Care schedule:',
      plans.map((p) => {
        const feed = p.task_type === 'fertilise' ? feedWords(feedOf(p, fertilisers), plant) : '';
        const every = everyWords(p.winter_days, p.summer_days, p.active_months ?? []);
        return `- ${p.custom_label ?? TASK_NAMES[p.task_type]} [${p.task_type}]: ${every}${due(p)}${feed ? `. ${feed}` : ''}`;
      }),
    ),
    ...list(
      'Jobs to do:',
      jobs.map((j) => `- ${j.label}`),
    ),
    ...list(
      'Care log, newest first:',
      log
        .slice(0, LOG_ENTRIES)
        .map(({ entry, ownName }) =>
          [
            `- ${entry.done_on}: ${entryWords(entry, ownName)}`,
            entry.amount_ml ? `, ${entry.amount_ml} ml` : '',
            entry.notes ? ` (${entry.notes})` : '',
          ].join(''),
        ),
    ),
    ...(log.length ? [] : ['', 'Care log: nothing logged yet']),
    ...list(
      'Earlier questions, newest first:',
      earlier
        .slice(0, EARLIER_QUESTIONS)
        .map((q) => `- ${q.created_at.slice(0, 10)}: ${q.question}\n  Answer: ${q.answer.answer}`),
    ),
  ]
    .join('\n')
    .slice(0, MAX_FACTS);
}

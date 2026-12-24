import { describe, expect, it } from '@jest/globals';
import { ASK_MODEL, askCost, askRequest, MAX_QUESTION, readAnswer } from '..';

const good = {
  answer: 'The soil stays wet for too long.',
  confidence: 'medium',
  do_now: ['Let the top half dry out.'],
  watch_for: ['More yellow leaves'],
  job: 'Remove the yellow leaf',
  schedule: { task: 'water', summer_days: 7, winter_days: 12 },
};

describe('readAnswer', () => {
  it('keeps a good answer as it is', () => {
    expect(readAnswer(good)).toEqual(good);
  });

  it.each([
    ['nothing', null],
    ['text', 'The soil is wet.'],
    ['an empty answer', { ...good, answer: '  ' }],
    ['a made-up confidence', { ...good, confidence: 'certain' }],
    ['no steps list', { ...good, do_now: undefined }],
  ])('refuses %s', (_, answer) => {
    expect(readAnswer(answer)).toBeNull();
  });

  it('shortens what is too long and leaves out empty steps', () => {
    const read = readAnswer({
      ...good,
      answer: 'a'.repeat(5000),
      do_now: ['', ' Wait ', 'b'.repeat(900), 'c', 'd', 'e', 'f'],
    })!;
    expect(read.answer).toHaveLength(1500);
    expect(read.do_now).toHaveLength(5);
    expect(read.do_now[0]).toBe('Wait');
    expect(read.do_now[1]).toHaveLength(300);
  });

  it('drops an offer that the app could not save, and keeps the answer', () => {
    const offers = [
      { job: 'x'.repeat(121), schedule: { task: 'water', summer_days: 0, winter_days: 7 } },
      { job: '', schedule: { task: 'water', summer_days: 7, winter_days: 91 } },
      { job: 5, schedule: { task: 'custom', summer_days: 7, winter_days: 7 } },
    ];
    for (const offer of offers)
      expect(readAnswer({ ...good, ...offer })).toEqual({ ...good, job: null, schedule: null });
    const repot = { task: 'repot', summer_days: 365, winter_days: 365 };
    expect(readAnswer({ ...good, schedule: repot })?.schedule).toEqual(repot);
  });
});

describe('askRequest', () => {
  const request = {
    id: '11111111-1111-1111-1111-111111111111',
    plantId: '22222222-2222-2222-2222-222222222222',
    question: ' Why? ',
    photoPath: null,
    facts: '',
  };
  it('trims the question, and refuses an empty or a very long one', () => {
    expect(askRequest.parse(request).question).toBe('Why?');
    expect(askRequest.safeParse({ ...request, question: ' ' }).success).toBe(false);
    const long = 'a'.repeat(MAX_QUESTION + 1);
    expect(askRequest.safeParse({ ...request, question: long }).success).toBe(false);
  });
});

describe('askCost', () => {
  it('is about five cents for a question with a photo', () => {
    const usage = { input_tokens: 6000, output_tokens: 1500 };
    expect(askCost([{ model: ASK_MODEL, usage }])).toBe(0.054);
  });
  it('adds up tries on two models, and rounds up', () => {
    const usage = { input_tokens: 1000, output_tokens: 100, cache_creation_input_tokens: 100, cache_read_input_tokens: null }; // prettier-ignore
    expect(askCost([{ model: ASK_MODEL, usage }, { model: 'claude-opus-4-8', usage }])).toBe(0.01463); // prettier-ignore
    expect(askCost([{ model: ASK_MODEL, usage: { input_tokens: 1, output_tokens: 0 } }])).toBe(0.00001); // prettier-ignore
  });
});

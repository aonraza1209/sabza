// How asking, its problems and its offers are worded.
import type { Answer, AskProblem } from '@core';

export const SURE: Record<Answer['confidence'], string> = {
  high: 'Fairly sure',
  medium: 'Not certain',
  low: 'A guess',
};

/** After these it may have been sent, so trying again uses the same id and isn't charged twice. */
export const MAYBE_SENT: readonly AskProblem[] = ['offline', 'busy'];

/** The limit starts again on the first of the month, in UTC like the AI service's bill. */
export function nextMonth(now: Date): string {
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(first); // prettier-ignore
}

export function problemWords(problem: AskProblem, now: Date): string {
  return {
    offline: 'No answer yet, because the connection failed. Try again when you’re online.',
    limit: `This month’s questions are used up. You can ask again from ${nextMonth(now)}.`,
    not_open: 'Asking isn’t switched on for this household yet.',
    busy: 'Sabza is still working on this question. Try again in a minute.',
    failed: 'No answer came back. Try again, or word it differently.',
  }[problem];
}

export const MAX_NOTES = 1000; // plants.notes

/** The notes with an answer added at the end. Null when there is no room for it. */
export function withAnswer(notes: string, day: string, answer: string): string | null {
  const all = [notes.trim(), `${day}: ${answer}`].filter(Boolean).join('\n\n');
  return all.length <= MAX_NOTES ? all : null;
}

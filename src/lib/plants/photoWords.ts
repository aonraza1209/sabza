// How a new plant from a photo is worded: the names, the check on them, and what went wrong.
import type { AskProblem, Found, Match } from '@core';
import { nextMonth, SURE } from '@/lib/ask/words';

/** 'Claude: fairly sure. Pl@ntNet: 82%' */
export function sureWords({ confidence, score }: Match): string {
  return [
    confidence ? `Claude: ${SURE[confidence].toLowerCase()}` : 'Not named by Claude',
    ...(score === null ? [] : [`Pl@ntNet: ${Math.round(score * 100)}%`]),
  ].join('. ');
}

export const CHECK_WORDS: Record<Found['check'], string> = {
  agree: 'Claude and Pl@ntNet both think it is the first one.',
  differ: 'Claude and Pl@ntNet disagree. Compare your plant with pictures of each before you choose.', // prettier-ignore
  unchecked: 'Pl@ntNet couldn’t check the name this time. Make sure it is right before you choose.',
};

/** Repeated on the draft, unless both named the same plant and the person chose it. */
export function doubtWords(found: Found | null, chosen: Match | null): string {
  if (!chosen || (found?.check === 'agree' && chosen === found.matches[0])) return '';
  return found?.check === 'differ'
    ? 'Claude and Pl@ntNet disagreed on the name, so check it once more before you save.'
    : 'The name has no second check, so make sure it is right before you save.';
}

export const unclearWords = ({ photo, tip }: Found) =>
  [
    photo === 'no_plant' ? 'There is no plant to see in that photo.' : 'That photo isn’t clear enough to tell.', // prettier-ignore
    tip || 'Take one in daylight, with a few whole leaves in it.',
  ].join(' ');

export function photoProblemWords(problem: AskProblem, now: Date): string {
  return {
    offline: 'That didn’t work, because the connection failed. Try again when you’re online.',
    limit: `This month’s AI budget is used up. You can use a photo again from ${nextMonth(now)}, or fill in the plant yourself.`,
    not_open: 'Using a photo isn’t switched on for this household yet.',
    busy: 'Sabza is still working on it. Try again in a minute.',
    failed: 'No answer came back. Try again, or use another photo.',
  }[problem];
}

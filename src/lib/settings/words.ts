// How the settings page words things, and what may be typed there.
import { z } from 'zod';
import { householdForm } from '@/lib/auth/validation';
import type { AuthFailure } from '@/lib/auth/messages';
import type { Member, MemberProblem } from '@/lib/data/members';

export const settingsForm = householdForm.extend({ timeZone: z.string().min(1) });

const PROBLEMS: Record<MemberProblem, string> = {
  offline: 'Can’t reach Sabza. Check your connection and try again.',
  last_owner: 'A household needs an owner. Make someone else an owner first.',
  failed: 'That didn’t work. Close this page, open it again, and have another try.',
};
export const problemWords = (problem: MemberProblem) => PROBLEMS[problem];

/** For `useForm`, which words the failure itself. */
export const asFailure = (problem: MemberProblem | null): AuthFailure | null =>
  problem && (problem === 'offline' ? { status: 0 } : { code: problem });

export const ROLE_NAMES = { owner: 'Owner', member: 'Member' } as const;
export const nameOf = (member: Pick<Member, 'email'>) => member.email ?? 'Deleted account';

/** 'America/New_York' as 'America, New York'. */
export const zoneWords = (zone: string) => zone.replaceAll('_', ' ').split('/').join(', ');

/** Every time zone this device knows, always with the one in use. */
export function zoneOptions(current: string): [string, string][] {
  const known = Intl.supportedValuesOf?.('timeZone') ?? [];
  return [...new Set([current, ...known])]
    .map((zone): [string, string] => [zone, zoneWords(zone)])
    .sort((a, b) => a[1].localeCompare(b[1]));
}

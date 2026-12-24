// The household itself and the people in it. These need a connection: nothing here is kept on the device.
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { isTemporary } from './sync';

const memberRow = z.object({
  id: z.string(),
  user_id: z.string(),
  /** Null when the account is gone. */
  email: z.string().nullable(),
  role: z.enum(['owner', 'member']),
});
export type Member = z.output<typeof memberRow>;
export type Role = Member['role'];
export type MemberProblem =
  | 'offline'
  | 'last_owner'
  | 'too_many_invitations'
  | 'other_household'
  | 'invitation_over'
  | 'failed';

const KNOWN = ['last_owner', 'too_many_invitations', 'other_household', 'invitation_over'] as const;
export const problemOf = (error: { message: string }, status: number): MemberProblem =>
  isTemporary(status) ? 'offline' : (KNOWN.find((k) => k === error.message) ?? 'failed');

/** The people in the household, longest here first. */
export async function listMembers(
  client: SupabaseClient,
  orgId: string,
): Promise<{ members: Member[] } | { problem: MemberProblem }> {
  const { data, error, status } = await client.rpc('household_members', { p_org: orgId });
  if (error) return { problem: problemOf(error, status) };
  const read = z.array(memberRow).safeParse(data);
  return read.success ? { members: read.data } : { problem: 'failed' };
}

/** Null when it worked. */
export async function changeRole(client: SupabaseClient, memberId: string, role: Role) {
  const { error, status } = await client.rpc('set_member_role', { p_member: memberId, p_role: role }); // prettier-ignore
  return error && problemOf(error, status);
}

/** Also how someone leaves. Null when it worked. */
export async function removeMember(client: SupabaseClient, memberId: string) {
  const { error, status } = await client.rpc('remove_member', { p_member: memberId });
  return error && problemOf(error, status);
}

export async function changeHousehold(
  client: SupabaseClient,
  orgId: string,
  fields: { name: string; timeZone: string },
): Promise<MemberProblem | null> {
  const { data, error, status } = await client
    .from('orgs')
    .update({ name: fields.name, time_zone: fields.timeZone })
    .eq('id', orgId)
    .select('id');
  if (error) return problemOf(error, status);
  // Someone who isn't an owner changes nothing, without an error.
  return data.length ? null : 'failed';
}

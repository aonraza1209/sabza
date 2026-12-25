// Invitations to the household. Making and seeing them needs a connection, and is for owners only.
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { problemOf, type MemberProblem } from './members';

const invitationRow = z.object({ id: z.string(), name: z.string(), expires_at: z.string() });
export type Invitation = z.output<typeof invitationRow>;

export type Invitations = { invitations: Invitation[] } | { problem: MemberProblem };

/** The ones that still work, newest first. Empty for anyone who isn't an owner. */
export async function listInvitations(client: SupabaseClient, orgId: string): Promise<Invitations> {
  const { data, error, status } = await client
    .from('invitations')
    .select('id, name, expires_at')
    .eq('org_id', orgId)
    .is('deleted_at', null)
    .is('accepted_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false });
  if (error) return { problem: problemOf(error, status) };
  const read = z.array(invitationRow).safeParse(data);
  return read.success ? { invitations: read.data } : { problem: 'failed' };
}

/** The token goes in the link. It can't be asked for again. */
export async function createInvitation(
  client: SupabaseClient,
  orgId: string,
  name: string,
): Promise<{ token: string } | { problem: MemberProblem }> {
  const { data, error, status } = await client.rpc('create_invitation', { p_org: orgId, p_name: name }); // prettier-ignore
  if (error) return { problem: problemOf(error, status) };
  return typeof data === 'string' ? { token: data } : { problem: 'failed' };
}

/** Null when it worked. */
export async function cancelInvitation(client: SupabaseClient, id: string) {
  const { error, status } = await client.rpc('cancel_invitation', { p_id: id });
  return error && problemOf(error, status);
}

/** The household a link leads to. Works before signing in. */
export async function findInvitation(
  client: SupabaseClient,
  token: string,
): Promise<{ household: string } | { problem: MemberProblem }> {
  const { data, error, status } = await client.rpc('invitation_household', { p_token: token });
  if (error) return { problem: problemOf(error, status) };
  return typeof data === 'string' ? { household: data } : { problem: 'invitation_over' };
}

/** Joins the household. Null when it worked. */
export async function acceptInvitation(client: SupabaseClient, token: string) {
  const { error, status } = await client.rpc('accept_invitation', { p_token: token });
  return error && problemOf(error, status);
}

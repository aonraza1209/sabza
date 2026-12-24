// Sends requests to the Edge Functions that ask the AI.
import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
import {
  readFound,
  readPlan,
  readProblem,
  type AiPlan,
  type AskProblem,
  type AskRequest,
  type Found,
  type NewPlantRequest,
} from '@core';

async function send(client: SupabaseClient, name: string, body: object) {
  const { data, error } = await client.functions.invoke(name, { body });
  if (!error) return { data: data as unknown };
  // Anything else means that the connection failed.
  if (!(error instanceof FunctionsHttpError)) return { problem: 'offline' as const };
  const reply = error.context as Response;
  const problem = readProblem(await reply.json().catch(() => null));
  // Supabase itself answers 404 while the function isn't there yet.
  return { problem: problem ?? (reply.status === 404 ? 'not_open' : 'failed') };
}

/** Null when it was answered: the function saves the answer itself. */
export async function askPlant(
  client: SupabaseClient,
  request: AskRequest,
): Promise<AskProblem | null> {
  return (await send(client, 'ask-plant', request)).problem ?? null;
}

type Step = NewPlantRequest['step'];
export type NewPlantAsk<S extends Step = Step> = Omit<
  Extract<NewPlantRequest, { step: S }>,
  'orgId' | 'step'
>;
export type NewPlantReply<T> = { problem: AskProblem } | { result: T };

async function newPlant<T>(
  client: SupabaseClient,
  request: NewPlantRequest,
  read: (result: unknown) => T | null,
): Promise<NewPlantReply<T>> {
  const { data, problem } = await send(client, 'new-plant', request);
  if (problem) return { problem };
  const result = read((data as { result?: unknown } | null)?.result);
  return result ? { result } : { problem: 'failed' };
}

/** Which plant is in the photo. */
export const identifyPlant = (
  client: SupabaseClient,
  orgId: string,
  ask: NewPlantAsk<'identify'>,
) => newPlant<Found>(client, { ...ask, orgId, step: 'identify' }, readFound);

/** A description and a care plan for a plant by name. */
export const draftPlan = (client: SupabaseClient, orgId: string, ask: NewPlantAsk<'plan'>) =>
  newPlant<AiPlan>(client, { ...ask, orgId, step: 'plan' }, readPlan);

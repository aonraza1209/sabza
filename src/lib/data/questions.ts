// Sends a question to the ask-plant Edge Function, which asks the AI and saves the answer.
import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
import { readProblem, type AskProblem, type AskRequest } from '@core';

/** Null when it was answered. */
export async function askPlant(
  client: SupabaseClient,
  request: AskRequest,
): Promise<AskProblem | null> {
  const { error } = await client.functions.invoke('ask-plant', { body: request });
  if (!error) return null;
  // Anything else means that the connection failed.
  if (!(error instanceof FunctionsHttpError)) return 'offline';
  const reply = error.context as Response;
  const problem = readProblem(await reply.json().catch(() => null));
  // Supabase itself answers 404 while the function isn't there yet.
  return problem ?? (reply.status === 404 ? 'not_open' : 'failed');
}

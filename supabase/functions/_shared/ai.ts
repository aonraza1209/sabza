// What the functions that use the AI share: who is asking, the replies, and the paid request itself.
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { createClient } from '@supabase/supabase-js';
import type { z } from 'zod';
import {
  ASK_MAX_TOKENS,
  ASK_MODEL,
  askCost,
  type AskProblem,
} from '../../../packages/core/src/ask.ts';

// Supabase's own addition to Deno.
declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void };

/** Set aside for each request until its real cost is known. */
export const RESERVE_USD = 0.25;
/** Under Supabase's own limit of 150 seconds for a reply. */
const AI_TIMEOUT_MS = 120_000;

const CORS = {
  'Access-Control-Allow-Origin': '*', // access depends on the login, not on the address
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
export const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: CORS });
export const problem = (error: AskProblem, status: number) => reply({ error }, status);

/** Supabase gives its keys as a list by name. Older projects have the single key only. */
function key(list: string, old: string): string {
  const keys = JSON.parse(Deno.env.get(list) || '{}') as Record<string, string>;
  return keys.default ?? Deno.env.get(old) ?? '';
}
const options = { auth: { persistSession: false, autoRefreshToken: false } };

/** Acts as the person asking, so the access rules decide what it can read. */
export async function whoAsks(request: Request) {
  const authorization = request.headers.get('Authorization') ?? '';
  const asPerson = createClient(
    Deno.env.get('SUPABASE_URL')!,
    key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'),
    { ...options, global: { headers: { Authorization: authorization } } },
  );
  const { data } = await asPerson.auth.getUser(authorization.replace(/^Bearer /i, ''));
  return { asPerson, userId: data.user?.id };
}

/** Only for the database functions that keep the monthly limit. */
export const openLimits = () =>
  createClient(
    Deno.env.get('SUPABASE_URL')!,
    key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'),
    options,
  );

export const claudeKey = () => Deno.env.get('ANTHROPIC_API_KEY')?.trim();

/**
 * Asks Claude for an answer of a set shape. `answer` is null when there is none to use. `cost` is
 * null when it isn't known whether the request was charged.
 */
export async function askClaude(ask: {
  apiKey: string;
  system: string;
  shape: z.ZodType;
  words: string;
  /** A JPEG, as base64. */
  photo: string | null;
}): Promise<{ answer: unknown; cost: number | null }> {
  try {
    const claude = new Anthropic({ apiKey: ask.apiKey, timeout: AI_TIMEOUT_MS, maxRetries: 0 });
    const message = await claude.beta.messages.create({
      model: ASK_MODEL,
      max_tokens: ASK_MAX_TOKENS,
      // If a safety check stops a harmless question, such as one about pesticides, another model tries.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: ask.system,
      output_config: { effort: 'medium', format: betaZodOutputFormat(ask.shape) },
      messages: [
        {
          role: 'user',
          content: [
            ...(ask.photo
              ? [
                  {
                    type: 'image' as const,
                    source: {
                      type: 'base64' as const,
                      media_type: 'image/jpeg' as const,
                      data: ask.photo,
                    },
                  },
                ]
              : []),
            { type: 'text', text: ask.words },
          ],
        },
      ],
    });
    const tries = (message.usage.iterations ?? []).flatMap((i) =>
      'model' in i && i.model ? [{ model: i.model, usage: i }] : [],
    );
    const cost = askCost(tries.length ? tries : [{ model: message.model, usage: message.usage }]);
    if (message.stop_reason !== 'end_turn') {
      console.error('No usable answer', message.stop_reason);
      return { answer: null, cost };
    }
    try {
      const text = message.content.findLast((block) => block.type === 'text')?.text ?? '';
      return { answer: JSON.parse(text), cost };
    } catch {
      return { answer: null, cost }; // not JSON
    }
  } catch (e) {
    // A refused request isn't charged. After a lost connection nobody knows.
    const refused = e instanceof Anthropic.APIError && typeof e.status === 'number';
    console.error('Claude', refused ? `${e.status} ${e.type ?? ''}` : (e as Error).name);
    return { answer: null, cost: refused ? 0 : null };
  }
}

/** Runs a function that answers POST requests from the app. */
export function serve(answer: (request: Request) => Promise<Response>) {
  Deno.serve(async (request) => {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (request.method !== 'POST') return problem('failed', 405);
    try {
      // Goes on when the person closes the app: they paid for the answer, so it is saved.
      const work = answer(request);
      EdgeRuntime.waitUntil(work.catch(() => undefined));
      return await work;
    } catch (e) {
      console.error((e as Error).name);
      return problem('failed', 500);
    }
  });
}

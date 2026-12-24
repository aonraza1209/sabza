// Answers a question about a plant with Claude. The AI key stays here, never in the app.
// The order matters: who is asking, then the monthly limit, and only then the paid request.
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { createClient } from '@supabase/supabase-js';
import { Buffer } from 'node:buffer';
import {
  aiAnswer,
  ASK_INSTRUCTIONS,
  ASK_MAX_TOKENS,
  ASK_MODEL,
  askCost,
  askRequest,
  readAnswer,
  type AskProblem,
} from '../../../packages/core/src/ask.ts';

// Supabase's own addition to Deno.
declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void };

/** Set aside for each question until its real cost is known. */
const RESERVE_USD = 0.25;
/** Under Supabase's own limit of 150 seconds for a reply. */
const AI_TIMEOUT_MS = 120_000;
const PHOTO_BUCKET = 'plant-photos';

const CORS = {
  'Access-Control-Allow-Origin': '*', // access depends on the login, not on the address
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });
const problem = (error: AskProblem, status: number) => reply({ error }, status);

/** Supabase gives its keys as a list by name. Older projects have the single key only. */
function key(list: string, old: string): string {
  const keys = JSON.parse(Deno.env.get(list) || '{}') as Record<string, string>;
  return keys.default ?? Deno.env.get(old) ?? '';
}

async function answer(request: Request): Promise<Response> {
  const url = Deno.env.get('SUPABASE_URL')!;
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const authorization = request.headers.get('Authorization') ?? '';
  // Acts as the person asking, so the access rules decide which photo it can read.
  const asPerson = createClient(url, key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'), {
    ...options,
    global: { headers: { Authorization: authorization } },
  });
  const { data: login } = await asPerson.auth.getUser(authorization.replace(/^Bearer /i, ''));
  if (!login.user) return problem('failed', 401);

  const asked = askRequest.safeParse(await request.json().catch(() => null));
  if (!asked.success) return problem('failed', 400);
  const { id, plantId, question, photoPath, facts } = asked.data;

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY')?.trim();
  if (!apiKey) return problem('not_open', 503);

  let photo: string | null = null;
  if (photoPath) {
    const { data } = await asPerson.storage.from(PHOTO_BUCKET).download(photoPath);
    if (!data) return problem('failed', 404);
    photo = Buffer.from(await data.arrayBuffer()).toString('base64');
  }

  // Only for the two functions that keep the monthly limit.
  const limits = createClient(
    url,
    key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'),
    options,
  );
  const { data: start, error } = await limits.rpc('start_question', {
    p_id: id,
    p_plant: plantId,
    p_user: login.user.id,
    p_question: question,
    p_photo: photoPath,
    p_reserve: RESERVE_USD,
  });
  if (error) {
    console.error('start_question', error.message);
    return problem('failed', 500);
  }
  if (start === 'answered') return reply({ id }); // it arrived last time, but the reply was lost
  if (start === 'asking') return problem('busy', 409);
  if (start === 'limit') return problem('limit', 429);
  if (start === 'not_open') return problem('not_open', 403);
  if (start !== 'ok') return problem('failed', 404);

  const finish = async (found: ReturnType<typeof readAnswer>, cost: number | null) => {
    const saved = await limits.rpc('finish_question', { p_id: id, p_answer: found, p_cost: cost });
    if (saved.error) console.error('finish_question', saved.error.message);
    return found && !saved.error ? reply({ id }) : problem('failed', 502);
  };

  try {
    const claude = new Anthropic({ apiKey, timeout: AI_TIMEOUT_MS, maxRetries: 0 });
    const message = await claude.beta.messages.create({
      model: ASK_MODEL,
      max_tokens: ASK_MAX_TOKENS,
      // If a safety check stops a harmless question, such as one about pesticides, another model tries.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: ASK_INSTRUCTIONS,
      output_config: { effort: 'medium', format: betaZodOutputFormat(aiAnswer) },
      messages: [
        {
          role: 'user',
          content: [
            ...(photo
              ? [
                  {
                    type: 'image' as const,
                    source: {
                      type: 'base64' as const,
                      media_type: 'image/jpeg' as const,
                      data: photo,
                    },
                  },
                ]
              : []),
            {
              type: 'text',
              text: `<facts>\n${facts}\n</facts>\n\n<question>\n${question}\n</question>`,
            },
          ],
        },
      ],
    });
    const tries = (message.usage.iterations ?? []).flatMap((i) =>
      'model' in i && i.model ? [{ model: i.model, usage: i }] : [],
    );
    const cost = askCost(tries.length ? tries : [{ model: message.model, usage: message.usage }]);
    const text = message.content.findLast((block) => block.type === 'text')?.text ?? '';
    let found: ReturnType<typeof readAnswer> = null;
    if (message.stop_reason === 'end_turn') {
      try {
        found = readAnswer(JSON.parse(text));
      } catch {
        // Not JSON: treated as no answer.
      }
    }
    if (!found) console.error('No usable answer', message.stop_reason);
    return await finish(found, cost);
  } catch (e) {
    // A refused request isn't charged. After a lost connection nobody knows.
    const refused = e instanceof Anthropic.APIError && typeof e.status === 'number';
    console.error('Claude', refused ? `${e.status} ${e.type ?? ''}` : (e as Error).name);
    return finish(null, refused ? 0 : null);
  }
}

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

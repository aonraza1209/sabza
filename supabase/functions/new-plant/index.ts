// A new plant from a photo, in two steps: name it, then draft its care plan. Nothing is saved as a
// plant here: the person checks the draft in the app first.
// The order matters: who is asking, then the monthly limit, and only then the paid request.
import { Buffer } from 'node:buffer';
import {
  aiMatches,
  aiPlan,
  combineNames,
  IDENTIFY_INSTRUCTIONS,
  newPlantRequest,
  PLAN_INSTRUCTIONS,
  readPlan,
  readPlantNet,
  type SecondName,
} from '../../../packages/core/src/newPlant.ts';
import {
  askClaude,
  claudeKey,
  openLimits,
  problem,
  reply,
  RESERVE_USD,
  serve,
  whoAsks,
} from '../_shared/ai.ts';

const PLANTNET_TIMEOUT_MS = 20_000;
/** Set only in tests, to a stand-in. */
const PLANTNET_URL = Deno.env.get('PLANTNET_URL') ?? 'https://my-api.plantnet.org';

/** Free, up to 500 a day. Null when it can't help: the names then go without a second check. */
async function askPlantNet(photo: string): Promise<SecondName[] | null> {
  const apiKey = Deno.env.get('PLANTNET_API_KEY')?.trim();
  if (!apiKey) return null;
  try {
    const form = new FormData();
    form.append('images', new Blob([Buffer.from(photo, 'base64')], { type: 'image/jpeg' }), 'plant.jpg'); // prettier-ignore
    form.append('organs', 'auto');
    const url = `${PLANTNET_URL}/v2/identify/all?${new URLSearchParams({ 'api-key': apiKey, 'nb-results': '5', lang: 'en' })}`;
    const response = await fetch(url, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(PLANTNET_TIMEOUT_MS),
    });
    if (!response.ok) {
      await response.body?.cancel();
      // 404 means that it sees no plant it knows. Never log the address: it holds the key.
      if (response.status !== 404) console.error('Pl@ntNet', response.status);
      return null;
    }
    return readPlantNet(await response.json());
  } catch (e) {
    console.error('Pl@ntNet', (e as Error).name);
    return null;
  }
}

serve(async (request) => {
  const { userId } = await whoAsks(request);
  if (!userId) return problem('failed', 401);

  const asked = newPlantRequest.safeParse(await request.json().catch(() => null));
  if (!asked.success) return problem('failed', 400);
  const wish = asked.data;

  const apiKey = claudeKey();
  if (!apiKey) return problem('not_open', 503);

  const limits = openLimits();
  const { data: start, error } = await limits.rpc('start_draft', {
    p_id: wish.id,
    p_org: wish.orgId,
    p_user: userId,
    p_step: wish.step,
    p_reserve: RESERVE_USD,
  });
  if (error) {
    console.error('start_draft', error.message);
    return problem('failed', 500);
  }
  // It arrived last time, but the reply was lost.
  if (start.status === 'answered') return reply({ result: start.result });
  if (start.status === 'asking') return problem('busy', 409);
  if (start.status === 'limit') return problem('limit', 429);
  if (start.status === 'not_open') return problem('not_open', 403);
  if (start.status !== 'ok') return problem('failed', 404);

  let result: unknown;
  let cost: number | null;
  if (wish.step === 'identify') {
    const [claude, second] = await Promise.all([
      askClaude({
        apiKey,
        system: IDENTIFY_INSTRUCTIONS,
        shape: aiMatches,
        words: 'Which plant is this?',
        photo: wish.photo,
      }),
      askPlantNet(wish.photo),
    ]);
    cost = claude.cost;
    result = combineNames(claude.answer, second);
  } else {
    const claude = await askClaude({
      apiKey,
      system: PLAN_INSTRUCTIONS,
      shape: aiPlan,
      words: [
        `<plant>${wish.name}${wish.scientific ? ` (${wish.scientific})` : ''}</plant>`,
        `<light_where_it_stands>${wish.light ?? 'not known'}</light_where_it_stands>`,
      ].join('\n'),
      photo: null,
    });
    cost = claude.cost;
    result = readPlan(claude.answer);
  }

  const saved = await limits.rpc('finish_draft', { p_id: wish.id, p_result: result, p_cost: cost });
  if (saved.error) console.error('finish_draft', saved.error.message);
  return result && !saved.error ? reply({ result }) : problem('failed', 502);
});

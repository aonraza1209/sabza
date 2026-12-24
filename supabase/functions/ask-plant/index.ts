// Answers a question about a plant with Claude. The AI key stays here, never in the app.
// The order matters: who is asking, then the monthly limit, and only then the paid request.
import { Buffer } from 'node:buffer';
import {
  aiAnswer,
  ASK_INSTRUCTIONS,
  askRequest,
  readAnswer,
} from '../../../packages/core/src/ask.ts';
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

const PHOTO_BUCKET = 'plant-photos';

serve(async (request) => {
  const { asPerson, userId } = await whoAsks(request);
  if (!userId) return problem('failed', 401);

  const asked = askRequest.safeParse(await request.json().catch(() => null));
  if (!asked.success) return problem('failed', 400);
  const { id, plantId, question, photoPath, facts } = asked.data;

  const apiKey = claudeKey();
  if (!apiKey) return problem('not_open', 503);

  let photo: string | null = null;
  if (photoPath) {
    const { data } = await asPerson.storage.from(PHOTO_BUCKET).download(photoPath);
    if (!data) return problem('failed', 404);
    photo = Buffer.from(await data.arrayBuffer()).toString('base64');
  }

  const limits = openLimits();
  const { data: start, error } = await limits.rpc('start_question', {
    p_id: id,
    p_plant: plantId,
    p_user: userId,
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

  const { answer, cost } = await askClaude({
    apiKey,
    system: ASK_INSTRUCTIONS,
    shape: aiAnswer,
    words: `<facts>\n${facts}\n</facts>\n\n<question>\n${question}\n</question>`,
    photo,
  });
  const found = readAnswer(answer);
  const saved = await limits.rpc('finish_question', { p_id: id, p_answer: found, p_cost: cost });
  if (saved.error) console.error('finish_question', saved.error.message);
  return found && !saved.error ? reply({ id }) : problem('failed', 502);
});

/// <reference types="node" />
/**
 * The new-plant Edge Function against a local Supabase, with stand-ins for Claude and Pl@ntNet.
 * Run with `npm run test:sync`. supabase/functions/.env must point it here: see docs/TEST_PLAN.md.
 */
import { afterAll, beforeAll, beforeEach, expect, it, jest } from '@jest/globals';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { draftPlan, identifyPlant } from '../../src/lib/data/questions';

const url = process.env.SYNC_TEST_URL ?? 'http://127.0.0.1:54321';
const key = process.env.SYNC_TEST_KEY ?? '';
const AI_PORT = 54390;
const PLANTNET_PORT = 54391;
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(`${url}/`))
  throw new Error('This test only runs against a local database');
// The bare local API has no functions. CI has them.
const run = process.env.SYNC_TEST_JWT_SECRET ? it.skip : it;
jest.setTimeout(60_000);

const PHOTO = '/9j/2Q==';
const POTHOS = { common: 'Golden pothos', scientific: 'Epipremnum aureum', synonyms: ['Scindapsus aureus'], confidence: 'high', why: 'Heart-shaped leaves.' }; // prettier-ignore
const NAMED = { photo: 'clear', tip: '', matches: [POTHOS] };
const PLAN = {
  known: true,
  about: 'An easy climber.',
  safety: 'Harmful if eaten.',
  water: { summer_days: 7, winter_days: 12, dry_to: 'half' },
  soil: 'An airy mix.',
  repot_days: 730,
  feed: { product: 'Balanced liquid feed', strength: '50', days: 30, months: [4, 5], tip: '' },
  prune: null,
  pruning: 'Cut long stems.',
  light: { best: 'bright', lowest: 'low', strongest: 'bright', tip: '' },
};
const species = (name: string, score: number) => ({
  score,
  species: { scientificNameWithoutAuthor: name, commonNames: ['A name'] },
});
const says = (answer: unknown) => ({
  status: 200,
  body: {
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-6',
    content: [{ type: 'text', text: JSON.stringify(answer) }],
    stop_reason: 'end_turn',
    usage: { input_tokens: 5000, output_tokens: 1000 },
  } as object,
});

const servers: Server[] = [];
let claude = says(NAMED);
let plantNet: { status: number; body: object } = { status: 200, body: {} };
let asked: any[] = [];
let looked: { url: string; body: string }[] = [];
const admin = createClient(url, process.env.SYNC_TEST_ADMIN_KEY ?? 'none', {
  auth: { persistSession: false },
});
interface Home {
  client: SupabaseClient;
  orgId: string;
}
let mine: Home;
let theirs: Home;

async function newHome(): Promise<Home> {
  const user = { email: `${randomUUID()}@test.local`, password: randomUUID() };
  const made = await admin.auth.admin.createUser({ ...user, email_confirm: true });
  if (made.error) throw made.error;
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }); // prettier-ignore
  await client.auth.signInWithPassword(user);
  const { data: orgId } = await client.rpc('create_org', { p_name: 'Test home' });
  return { client, orgId };
}
const listen = (
  port: number,
  answer: (url: string, body: string) => { status: number; body: object },
) =>
  // prettier-ignore
  new Promise<void>((done) => {
    const server = createServer((request, response) => {
      const parts: Buffer[] = [];
      request.on('data', (part) => parts.push(part));
      request.on('end', () => {
        const { status, body } = answer(request.url ?? '', Buffer.concat(parts).toString('latin1'));
        response.writeHead(status, { 'content-type': 'application/json' });
        response.end(JSON.stringify(body));
      });
    });
    servers.push(server);
    server.listen(port, '0.0.0.0', done);
  });
const allow = (home: Home, monthly_limit_usd: number) =>
  admin.from('ai_access').upsert({ org_id: home.orgId, monthly_limit_usd }, { onConflict: 'org_id' }).throwOnError(); // prettier-ignore
const identify = (home: Home, id: string = randomUUID(), photo = PHOTO) =>
  identifyPlant(home.client, home.orgId, { id, photo });
const plan = (home: Home, name = 'Golden pothos', id: string = randomUUID()) =>
  draftPlan(home.client, home.orgId, { id, name, scientific: 'Epipremnum aureum', light: 'low' });
const saved = async (id: string) =>
  (await admin.from('ai_drafts').select('*').eq('id', id).maybeSingle()).data;

beforeAll(async () => {
  if (run === it.skip) return;
  await listen(AI_PORT, (_, body) => {
    asked.push(JSON.parse(body));
    return claude;
  });
  await listen(PLANTNET_PORT, (path, body) => {
    looked.push({ url: path, body });
    return plantNet;
  });
  [mine, theirs] = await Promise.all([newHome(), newHome()]);
});
beforeEach(() => {
  asked = [];
  looked = [];
  claude = says(NAMED);
  plantNet = { status: 200, body: { results: [species('Epipremnum aureum', 0.82)] } };
});
afterAll(async () => {
  for (const server of servers) server.close();
  await Promise.all([mine, theirs].map((h) => h?.client.auth.signOut({ scope: 'local' })));
});

run('is closed to households that were not let in, and to visitors', async () => {
  expect(await identify(mine)).toEqual({ problem: 'not_open' });
  const visitor = createClient(url, key, { auth: { persistSession: false } });
  expect(await identify({ ...mine, client: visitor })).toEqual({ problem: 'failed' });
  await allow(mine, 5);
  expect(await identify({ ...theirs, orgId: mine.orgId })).toEqual({ problem: 'failed' });
  expect(asked).toHaveLength(0);
  expect(looked).toHaveLength(0);
});

run('names the plant with both services, once, and keeps the cost', async () => {
  const id = randomUUID();
  const reply = await identify(mine, id);
  expect(reply).toMatchObject({
    result: { check: 'agree', matches: [{ common: 'Golden pothos', score: 0.82 }] },
  });
  expect(asked[0].messages[0].content[0].source).toMatchObject({ media_type: 'image/jpeg', data: PHOTO }); // prettier-ignore
  expect(asked[0]).toMatchObject({ model: 'claude-opus-5-6', max_tokens: 8000 });
  expect(looked[0]!.url).toContain('/v2/identify/all?api-key=stand-in');
  expect(looked[0]!.body).toContain('name="images"');
  expect(looked[0]!.body).toContain(Buffer.from(PHOTO, 'base64').toString('latin1'));
  expect(await saved(id)).toMatchObject({ step: 'identify', status: 'answered', cost_usd: 0.04 });

  expect(await identify(mine, id)).toEqual(reply); // the reply was lost: try again
  expect(asked).toHaveLength(1);
});

run('says so when the two disagree, and does without Pl@ntNet when it fails', async () => {
  plantNet = { status: 200, body: { results: [species('Philodendron hederaceum', 0.6)] } };
  expect(await identify(mine)).toMatchObject({
    result: { check: 'differ', matches: [{ score: null }, { scientific: 'Philodendron hederaceum' }] }, // prettier-ignore
  });
  for (const broken of [
    { status: 404, body: { message: 'Species not found' } },
    { status: 429, body: {} },
    { status: 200, body: { odd: true } },
  ]) {
    plantNet = broken;
    expect(await identify(mine)).toMatchObject({ result: { check: 'unchecked', matches: [{}] } });
  }
});

run('drafts a plan from the name, without a photo', async () => {
  claude = says(PLAN);
  const id = randomUUID();
  expect(await plan(mine, 'Golden pothos', id)).toEqual({ result: PLAN });
  expect(asked[0].messages[0].content).toHaveLength(1);
  expect(asked[0].messages[0].content[0].text).toContain('Golden pothos (Epipremnum aureum)');
  expect(looked).toHaveLength(0);
  expect(await saved(id)).toMatchObject({ step: 'plan', status: 'answered', result: PLAN });
});

run('keeps no answer it cannot use, and refuses what isn’t a photo', async () => {
  claude = says({ photo: 'clear' });
  const id = randomUUID();
  expect(await identify(mine, id)).toEqual({ problem: 'failed' });
  expect(await saved(id)).toMatchObject({ status: 'failed', result: null, cost_usd: 0.04 });
  asked = [];
  expect(await identify(mine, randomUUID(), 'aGVsbG8=')).toEqual({ problem: 'failed' });
  expect(asked).toHaveLength(0);
});

run('stops at the monthly limit without asking anyone', async () => {
  await allow(mine, 0.3); // more than 0.05 is spent by now, and a request sets 0.25 aside
  const id = randomUUID();
  expect(await identify(mine, id)).toEqual({ problem: 'limit' });
  expect(await saved(id)).toBeNull();
  expect(asked).toHaveLength(0);
  expect(looked).toHaveLength(0);
});

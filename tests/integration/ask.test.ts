/// <reference types="node" />
/**
 * The ask-plant Edge Function against a local Supabase, with a stand-in for the AI service.
 * Run with `npm run test:sync`. supabase/functions/.env must point it here: see docs/TEST_PLAN.md.
 */
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, beforeEach, expect, it, jest } from '@jest/globals';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { openHousehold } from '../../src/lib/data/household';
import { deviceStorage } from '../../src/lib/data/storage';

const url = process.env.SYNC_TEST_URL ?? 'http://127.0.0.1:54321';
const key = process.env.SYNC_TEST_KEY ?? '';
const AI_PORT = 54390;
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(`${url}/`))
  throw new Error('This test only runs against a local database');
// The bare local API has no functions. CI has them.
const run = process.env.SYNC_TEST_JWT_SECRET ? it.skip : it;
jest.setTimeout(60_000);

const ANSWER = {
  answer: 'The soil stays wet for too long.',
  confidence: 'medium',
  do_now: ['Let the top half dry out.'],
  watch_for: [],
  job: null,
  schedule: null,
};
const says = (text: string, stop_reason = 'end_turn') => ({
  status: 200,
  body: {
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-6',
    content: [{ type: 'text', text }],
    stop_reason,
    usage: { input_tokens: 5000, output_tokens: 1000 },
  } as object,
});

let ai: Server;
let next = says(JSON.stringify(ANSWER));
let asked: any[] = [];
const admin = createClient(url, process.env.SYNC_TEST_ADMIN_KEY ?? 'none', {
  auth: { persistSession: false },
});
interface Home {
  client: SupabaseClient;
  orgId: string;
  plantId: string;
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
  const plantId = randomUUID();
  const { error } = await client.from('plants').insert({ id: plantId, org_id: orgId, name: 'Ivy' });
  if (error) throw error;
  return { client, orgId, plantId };
}

async function ask(home: Home, change: object = {}) {
  const id = randomUUID();
  const body = { id, plantId: home.plantId, question: 'Why yellow?', photoPath: null, facts: 'Type: English ivy', ...change }; // prettier-ignore
  const { data, error } = await home.client.functions.invoke('ask-plant', { body });
  return { id: body.id, data, error: error && (await error.context.json()).error };
}
const saved = async (id: string) =>
  (await admin.from('plant_questions').select('*').eq('id', id).maybeSingle()).data;
async function until(done: () => boolean | Promise<boolean>) {
  for (let i = 0; i < 100; i++) {
    if (await done()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Took too long');
}
const allow = (home: Home, monthly_limit_usd: number) =>
  admin.from('ai_access').upsert({ org_id: home.orgId, monthly_limit_usd }, { onConflict: 'org_id' }).throwOnError(); // prettier-ignore

beforeAll(async () => {
  if (run === it.skip) return;
  ai = createServer((request, response) => {
    let text = '';
    request.on('data', (part) => (text += part));
    request.on('end', () => {
      asked.push(JSON.parse(text));
      response.writeHead(next.status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(next.body));
    });
  });
  await new Promise<void>((done) => ai.listen(AI_PORT, '0.0.0.0', done));
  expect((ai.address() as AddressInfo).port).toBe(AI_PORT);
  [mine, theirs] = await Promise.all([newHome(), newHome()]);
});
beforeEach(() => {
  asked = [];
  next = says(JSON.stringify(ANSWER));
});
afterAll(async () => {
  ai?.close();
  await Promise.all([mine, theirs].map((h) => h?.client.auth.signOut({ scope: 'local' })));
});

run('is closed to households that were not let in, and to visitors', async () => {
  expect((await ask(mine)).error).toBe('not_open');
  const visitor = createClient(url, key, { auth: { persistSession: false } });
  expect((await ask({ ...mine, client: visitor })).error).toBe('failed');
  expect(asked).toHaveLength(0);
});

run('answers with the photo and the facts, once, and keeps the cost', async () => {
  await allow(mine, 5);
  const photoPath = `${mine.orgId}/${mine.plantId}/${randomUUID()}.jpg`;
  const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' });
  const sent = await mine.client.storage.from('plant-photos').upload(photoPath, jpeg, { contentType: 'image/jpeg' }); // prettier-ignore
  expect(sent.error).toBeNull();

  const { id, error } = await ask(mine, { photoPath });
  expect(error).toBeNull();
  const [image, words] = asked[0].messages[0].content;
  expect(image.source).toMatchObject({ media_type: 'image/jpeg', data: '/9j/2Q==' });
  expect(words.text).toContain('Type: English ivy');
  expect(words.text).toContain('Why yellow?');
  expect(asked[0]).toMatchObject({ model: 'claude-opus-5-6', max_tokens: 8000 });
  expect(asked[0].output_config.format.type).toBe('json_schema');
  expect(await saved(id)).toMatchObject({ status: 'answered', answer: ANSWER, cost_usd: 0.04 });

  expect((await ask(mine, { id, photoPath })).error).toBeNull(); // the reply was lost: try again
  expect(asked).toHaveLength(1);
  const seen = await mine.client.from('plant_questions').select('id').eq('id', id);
  expect(seen.data).toHaveLength(1);
});

run('brings the answer to the app, which can delete it', async () => {
  const refused: unknown[] = [];
  const store = openHousehold({
    client: mine.client,
    orgId: mine.orgId,
    timeZone: 'Asia/Dubai',
    persistPlugin: deviceStorage(randomUUID(), mine.orgId),
    onRefused: (e) => refused.push(e),
  });
  await store.ready();
  await until(() => store.plants().length === 1);
  const id = randomUUID();
  // The answer from the test above may arrive at any time, so look for this one.
  const found = () => store.questionsOf(mine.plantId).find((q) => q.id === id);
  const request = { id, plantId: mine.plantId, question: 'Too wet?', photoPath: null, facts: '' };
  expect(await store.ask(request)).toBeNull();
  await until(() => !!found());
  expect(found()).toMatchObject({ id, answer: ANSWER });
  store.removeQuestion(id);
  expect(found()).toBeUndefined();
  await until(async () => !!(await saved(id)).deleted_at);
  expect(refused).toEqual([]);
});

run('keeps no answer it cannot use, and still counts what it cost', async () => {
  for (const bad of [
    says('Sorry!'),
    says('{"answer":""}'),
    says('', 'refusal'),
    says('{', 'max_tokens'),
  ]) {
    // prettier-ignore
    next = bad;
    const { id, error } = await ask(mine);
    expect(error).toBe('failed');
    expect(await saved(id)).toMatchObject({ status: 'failed', answer: null, cost_usd: 0.04 });
  }
});

run('costs nothing when the AI service refuses the request', async () => {
  next = {
    status: 529,
    body: { type: 'error', error: { type: 'overloaded_error', message: 'x' } },
  };
  const { id, error } = await ask(mine);
  expect(error).toBe('failed');
  expect(await saved(id)).toMatchObject({ status: 'failed', cost_usd: 0 });
});

run('stops at the monthly limit without asking the AI', async () => {
  await allow(mine, 0.45); // 0.24 is spent by now, and a question sets 0.25 aside
  const { id, error } = await ask(mine);
  expect(error).toBe('limit');
  expect(await saved(id)).toBeNull();
  expect(asked).toHaveLength(0);
  await allow(mine, 5);
});

run('never answers about another household’s plant or photo', async () => {
  await allow(theirs, 5);
  const theirPhoto = `${theirs.orgId}/${theirs.plantId}/${randomUUID()}.jpg`;
  expect((await ask({ ...mine, plantId: theirs.plantId })).error).toBe('failed');
  expect((await ask(mine, { photoPath: theirPhoto })).error).toBe('failed');
  expect((await ask(mine, { question: ' ' })).error).toBe('failed');
  expect(asked).toHaveLength(0);
  const { data } = await mine.client.from('plant_questions').select('id').eq('org_id', theirs.orgId); // prettier-ignore
  expect(data).toEqual([]);
});

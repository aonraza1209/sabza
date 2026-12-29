import 'fake-indexeddb/auto';
import { expect, it } from '@jest/globals';
import { createClient } from '@supabase/supabase-js';
import { openHousehold } from '../household';
import { deviceStorage } from '../storage';
import type { SaveRefusedError } from '../sync';

const ORG = '11111111-1111-4111-8111-111111111111';
type Refusal = { status: number; code: string };

/** A server that says no to every save until `says` is null. */
function server() {
  const db = { says: null as Refusal | null, saves: 0 };
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  const answer: typeof fetch = async (_, init) => {
    if ((init?.method ?? 'GET') === 'GET') return json(200, []);
    if (db.says) return json(db.says.status, { code: db.says.code, message: 'No' });
    db.saves += 1;
    const now = new Date().toISOString();
    const row = JSON.parse(String(init!.body));
    return json(200, [{ deleted_at: null, ...row, created_at: now, updated_at: now }]);
  };
  return { db, answer };
}

async function open(name: string, answer: typeof fetch) {
  const refused: SaveRefusedError[] = [];
  const store = openHousehold({
    client: createClient('http://sabza.test', 'key', {
      global: { fetch: answer },
      auth: { persistSession: false },
    }),
    orgId: ORG,
    timeZone: 'Asia/Dubai',
    persistPlugin: deviceStorage(name, ORG),
    onRefused: (e) => refused.push(e),
    retryDelayMs: 10,
  });
  await store.ready();
  return { store, refused };
}

async function eventually(check: () => void) {
  for (let left = 200; ; left--) {
    try {
      return check();
    } catch (e) {
      if (!left) throw e;
      await new Promise((r) => setTimeout(r, 20));
    }
  }
}
const soon = () => new Promise((r) => setTimeout(r, 200));

it.each([
  ['column', { status: 400, code: 'PGRST204' }],
  ['table', { status: 404, code: 'PGRST205' }],
])('keeps a change until the database has the new %s', async (what, says) => {
  const { db, answer } = server();
  db.says = says;
  const { store, refused } = await open(what, answer);
  store.addPlant({ name: 'Fern' });
  await soon();
  expect(store.plants().map((p) => p.name)).toEqual(['Fern']);
  expect(store.unsent()).toBeGreaterThan(0);

  db.says = null;
  await eventually(() => expect(store.unsent()).toBe(0));
  expect(db.saves).toBeGreaterThan(1); // the plant, then its care plans
  expect(store.plants()[0]!.created_at).toBeTruthy();
  expect(refused).toEqual([]);
});

it('still undoes a change that breaks a rule', async () => {
  const { db, answer } = server();
  db.says = { status: 400, code: '23514' };
  const { store, refused } = await open('rule', answer);
  store.addPlant({ name: 'Fern' });
  await eventually(() => expect(store.plants()).toEqual([]));
  expect(refused[0]?.table).toBe('plants');
});

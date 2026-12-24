/// <reference types="node" />
/**
 * Two devices sharing one household, against a real Supabase API and database.
 * Run with `npm run test:sync` after `supabase start`. Uses throwaway users, never production.
 */
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createHmac, randomUUID } from 'node:crypto';
import { openHousehold, type HouseholdStore } from '../../src/lib/data/household';
import { openPhotos } from '../../src/lib/data/photos';
import { deviceStorage } from '../../src/lib/data/storage';
import type { SaveRefusedError } from '../../src/lib/data/sync';

const url = process.env.SYNC_TEST_URL ?? 'http://127.0.0.1:54321';
const key = process.env.SYNC_TEST_KEY ?? '';
const jwtSecret = process.env.SYNC_TEST_JWT_SECRET; // only for a bare PostgREST without Auth
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(`${url}/`))
  throw new Error('The sync test only runs against a local database');

jest.setTimeout(60_000);

interface Network {
  online: boolean;
  /** Saves reach the server, but the reply is lost. */
  dropReplies: boolean;
}
interface User {
  id: string;
  email: string;
  password: string;
}
const NOW = new Date('2026-12-23T08:00:00Z');
const opened: SupabaseClient[] = [];

function token(sub: string) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', exp: 4102444800 })}`;
  return `${body}.${createHmac('sha256', jwtSecret as string)
    .update(body)
    .digest('base64url')}`;
}

async function connect(user: User, network: Network): Promise<SupabaseClient> {
  const fetcher: typeof fetch = async (input, init) => {
    // Safari's wording: the app must not depend on Chrome's "Failed to fetch".
    if (!network.online) throw new TypeError('Load failed');
    const target = jwtSecret ? String(input).replace('/rest/v1', '') : input;
    const reply = await fetch(target, init);
    if (network.dropReplies && init?.method && init.method !== 'GET')
      throw new TypeError('Load failed');
    return reply;
  };
  const client = createClient(url, key || 'local', {
    global: { fetch: fetcher },
    ...(jwtSecret
      ? { accessToken: async () => token(user.id) }
      : { auth: { persistSession: false, autoRefreshToken: false } }),
  });
  if (!jwtSecret) {
    const { error } = await client.auth.signInWithPassword(user);
    if (error) throw error;
    opened.push(client);
  }
  return client;
}

async function newUser(): Promise<User> {
  const user = { id: randomUUID(), email: `${randomUUID()}@test.local`, password: randomUUID() };
  if (jwtSecret) return user;
  // Skips the confirmation email. Works only with a local database's own admin key.
  const admin = createClient(url, process.env.SYNC_TEST_ADMIN_KEY ?? '', {
    auth: { persistSession: false },
  });
  const { data, error } = await admin.auth.admin.createUser({
    email: user.email,
    password: user.password,
    email_confirm: true,
  });
  if (error) throw error;
  return { ...user, id: data.user.id };
}

class Device {
  network: Network = { online: true, dropReplies: false };
  refused: SaveRefusedError[] = [];
  store!: HouseholdStore;
  client!: SupabaseClient;
  private readonly id = randomUUID();
  constructor(
    private readonly user: User,
    private readonly orgId: string,
  ) {}
  /** Opening again reads the same storage, like closing and reopening the app. */
  async open(): Promise<this> {
    this.client = this.network.online ? await connect(this.user, this.network) : this.client;
    this.store = openHousehold({
      client: this.client,
      orgId: this.orgId,
      timeZone: 'Asia/Dubai',
      persistPlugin: deviceStorage(`${this.user.id}-${this.id}`, this.orgId),
      onRefused: (e) => this.refused.push(e),
      retryDelayMs: 50,
      now: () => new Date(NOW),
    });
    await this.store.ready();
    return this;
  }
}

async function eventually(check: () => void | Promise<void>, ms = 15_000) {
  const end = Date.now() + ms;
  for (;;) {
    try {
      return await check();
    } catch (e) {
      if (Date.now() > end) throw e;
      await new Promise((r) => setTimeout(r, 50));
    }
  }
}
const allSent = async (d: Device) => {
  await new Promise((r) => setTimeout(r, 20)); // a change is queued just after it is made
  await eventually(() => expect(d.store.unsent()).toBe(0));
};
const waterPlan = (d: Device, plantId: string) =>
  d.store.plansOf(plantId).find((p) => p.task_type === 'water')!;
const waterDue = (d: Device, plantId: string) =>
  d.store
    .care()
    .find((c) => c.kind === 'plan' && c.plantId === plantId && c.taskType === 'water') as any;

let user: User;
let orgId: string;
let phone: Device;
let laptop: Device;

beforeAll(async () => {
  user = await newUser();
  const client = await connect(user, { online: true, dropReplies: false });
  const { data, error } = await client.rpc('create_org', { p_name: 'Test home' });
  if (error) throw error;
  orgId = data as string;
  phone = await new Device(user, orgId).open();
  laptop = await new Device(user, orgId).open();
});
afterAll(() => Promise.all(opened.map((c) => c.auth.signOut({ scope: 'local' }))));

describe('two devices', () => {
  let ivy: string;

  it('shares a new plant with its schedule', async () => {
    ivy = phone.store.addPlant({ name: 'Curly ivy' }, { summerDays: 5, winterDays: 7 });
    expect(phone.store.plants()).toHaveLength(1); // at once, before any reply
    await allSent(phone);
    await laptop.store.refresh();
    await eventually(() => expect(laptop.store.plants()[0]?.name).toBe('Curly ivy'));
    await eventually(() => expect(laptop.store.plansOf(ivy)).toHaveLength(6));
    expect(waterDue(laptop, ivy)).toMatchObject({ status: 'today' });
  });

  it('keeps care logged offline, through a restart, then shares it', async () => {
    phone.network.online = false;
    phone.store.logCare({ plantId: ivy, planId: waterPlan(phone, ivy).id, amount_ml: 250 });
    expect(waterDue(phone, ivy).next.dueOn).toBe('2026-12-30');
    await new Promise((r) => setTimeout(r, 400)); // a few failed tries
    expect(phone.refused).toEqual([]);

    await phone.open(); // close and reopen, still offline
    expect(phone.store.log(ivy)).toHaveLength(1);
    expect(phone.store.unsent()).toBeGreaterThan(0);
    expect(laptop.store.log(ivy)).toHaveLength(0);

    phone.network.online = true;
    await allSent(phone);
    await laptop.store.refresh();
    await eventually(() => expect(laptop.store.log(ivy)[0]?.amount_ml).toBe(250));
    expect(waterDue(laptop, ivy).next.dueOn).toBe('2026-12-30');
  });

  it('moves an entry to another plant, with the plan it counts towards, and back', async () => {
    const lily = laptop.store.addPlant({ name: 'Peace lily' });
    await allSent(laptop);
    await phone.store.refresh();
    await eventually(() => expect(phone.store.plansOf(lily)).toHaveLength(6));
    const entry = phone.store.log(ivy)[0]!;
    const undo = phone.store.updateEvent(entry.id, { plantId: lily, taskType: 'clean' });
    await allSent(phone);
    await laptop.store.refresh();
    const clean = phone.store.plansOf(lily).find((p) => p.task_type === 'clean')!;
    await eventually(() =>
      expect(laptop.store.log(lily)[0]).toMatchObject({ id: entry.id, care_plan_id: clean.id }),
    );
    undo();
    await allSent(phone);
    await laptop.store.refresh();
    await eventually(() =>
      expect(laptop.store.log(ivy)[0]).toMatchObject({ care_plan_id: entry.care_plan_id }),
    );
    expect(phone.refused).toEqual([]);
    laptop.store.removePlant(lily);
    await allSent(laptop);
  });

  it('undoes on both devices', async () => {
    const entry = phone.store.log(ivy)[0]!;
    phone.store.removeEvent(entry.id);
    expect(phone.store.log(ivy)).toHaveLength(0);
    await allSent(phone);
    await laptop.store.refresh();
    await eventually(() => expect(laptop.store.log(ivy)).toHaveLength(0));
    expect(waterDue(laptop, ivy).next.dueOn).toBe('2026-12-23');
  });

  it('keeps both edits when two devices change different things offline', async () => {
    phone.network.online = laptop.network.online = false;
    phone.store.updatePlant(ivy, { location: 'Living room' });
    laptop.store.updatePlant(ivy, { notes: 'Check for mites' });
    phone.network.online = laptop.network.online = true;
    await Promise.all([allSent(phone), allSent(laptop)]);
    await Promise.all([phone.store.refresh(), laptop.store.refresh()]);
    for (const d of [phone, laptop])
      await eventually(() =>
        expect(d.store.plants()[0]).toMatchObject({
          location: 'Living room',
          notes: 'Check for mites',
        }),
      );
  });

  it('saves once when the reply is lost', async () => {
    phone.network.dropReplies = true;
    phone.store.logCare({ plantId: ivy, taskType: 'clean' });
    await new Promise((r) => setTimeout(r, 400));
    phone.network.dropReplies = false;
    await allSent(phone);
    const { data } = await phone.client.from('care_events').select('id').eq('task_type', 'clean');
    expect(data).toHaveLength(1);
    expect(phone.refused).toEqual([]);
  });

  it('keeps a new feeding season when another device changes the interval', async () => {
    const feedOn = (d: Device) => d.store.plansOf(ivy).find((p) => p.task_type === 'fertilise')!;
    const { id } = feedOn(phone);
    laptop.store.updatePlan(id, { active_months: [4, 5] });
    await allSent(laptop);
    expect(feedOn(phone).active_months).toHaveLength(8); // the phone hasn't heard yet
    phone.store.updatePlan(id, { summer_days: 21 });
    await allSent(phone);
    await Promise.all([phone.store.refresh(), laptop.store.refresh()]);
    for (const d of [phone, laptop])
      await eventually(() =>
        expect(feedOn(d)).toMatchObject({ active_months: [4, 5], summer_days: 21 }),
      );
  });

  it('shares a feeding season cut short together with other changes', async () => {
    const feedOn = (d: Device) => d.store.plansOf(ivy).find((p) => p.task_type === 'fertilise')!;
    const after = { active_months: [4], summer_days: 49, feed_strength: 25 };
    phone.store.updatePlan(feedOn(phone).id, after);
    await allSent(phone);
    await laptop.store.refresh();
    for (const d of [phone, laptop]) await eventually(() => expect(feedOn(d)).toMatchObject(after));
  });

  it('waits for a new fertiliser before saving the plan that uses it', async () => {
    const feedOn = (d: Device) => d.store.plansOf(ivy).find((p) => p.task_type === 'fertilise')!;
    const fields = { name: 'GreenGrow', label_dose: 2.5, dose_unit: 'ml' as const };
    phone.network.online = false;
    const id = phone.store.addFertiliser(fields);
    phone.store.updatePlan(feedOn(phone).id, { fertiliser_id: id, feed_strength: 25 });
    await new Promise((r) => setTimeout(r, 400)); // a few failed tries
    phone.network.online = true;
    await allSent(phone);
    expect(phone.refused).toEqual([]);
    await laptop.store.refresh();
    await eventually(() =>
      expect(feedOn(laptop)).toMatchObject({ fertiliser_id: id, feed_strength: 25 }),
    );
    await eventually(() => expect(laptop.store.fertilisers()).toMatchObject([fields]));
  });

  it('undoes a change the server refuses, and says so', async () => {
    phone.store.updatePlan(waterPlan(phone, ivy).id, { winter_days: 0, active_months: [4] });
    await eventually(() => expect(phone.refused).toHaveLength(1));
    await eventually(() =>
      expect(waterPlan(phone, ivy)).toMatchObject({ winter_days: 7, active_months: [] }),
    );
    await allSent(phone);
  });
});

// The bare local API has no file storage, so this one needs a full Supabase. CI has it.
(jwtSecret ? it.skip : it)('shares a photo inside the household and with nobody else', async () => {
  const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' });
  const photosOf = (d: Device, who: User, refused: string[] = []) =>
    openPhotos({ client: d.client, userId: `${who.id}-${randomUUID()}`, orgId, onRefused: (path) => refused.push(path), retryDelayMs: 50 }); // prettier-ignore
  const mine = photosOf(phone, user);
  const path = await mine.add(randomUUID(), jpeg);
  await eventually(() => expect(mine.unsent()).toBe(0));
  expect((await photosOf(laptop, user).load(path))?.size).toBe(4);

  const stranger = await newUser();
  const spy = await new Device(stranger, orgId).open();
  const refused: string[] = [];
  const theirs = photosOf(spy, stranger, refused);
  expect(await theirs.load(path)).toBeNull();
  await theirs.add(randomUUID(), jpeg);
  await eventually(() => expect(refused).toHaveLength(1));
});

it("never shows one household another's plants", async () => {
  const stranger = await newUser();
  const spy = await new Device(stranger, orgId).open();
  await spy.store.refresh();
  expect(spy.store.plants()).toEqual([]);
  spy.store.addPlant({ name: 'Intruder' });
  await eventually(() => expect(spy.refused.length).toBeGreaterThan(0));
  await eventually(() => expect(spy.store.plants()).toEqual([]));
});

// Another member can only be put there with the admin key, which the bare local API has no use for.
(jwtSecret ? it.skip : it)(
  'an owner changes members, and a removed one is locked out',
  async () => {
    const [owner, guest] = [await newUser(), await newUser()];
    const mine = await connect(owner, { online: true, dropReplies: false });
    const { data: home } = await mine.rpc('create_org', { p_name: 'Shared' });
    const admin = createClient(url, process.env.SYNC_TEST_ADMIN_KEY ?? '', {
      auth: { persistSession: false },
    });
    const { error } = await admin
      .from('memberships')
      .insert({ org_id: home, user_id: guest.id, created_by: owner.id });
    expect(error).toBeNull();
    const [a, b] = [await new Device(owner, home).open(), await new Device(guest, home).open()];
    const people = async (d: Device) => {
      const found = await d.store.members();
      return 'members' in found ? found.members : [];
    };
    const [first, second] = await people(b);
    expect([first?.email, first?.role, second?.email, second?.role]).toEqual([owner.email, 'owner', guest.email, 'member']); // prettier-ignore

    expect(await b.store.changeHousehold({ name: 'Mine', timeZone: 'Asia/Dubai' })).toBe('failed');
    expect(await b.store.changeRole(second!.id, 'owner')).toBe('failed');
    expect(await a.store.removeMember(first!.id)).toBe('last_owner');
    expect(await a.store.changeHousehold({ name: 'Ours', timeZone: 'Europe/London' })).toBeNull();
    expect(await a.store.changeRole(second!.id, 'owner')).toBeNull();
    expect((await people(a)).map((m) => m.role)).toEqual(['owner', 'owner']);
    expect(await a.store.removeMember(second!.id)).toBeNull();
    expect(await people(b)).toEqual([]);
    a.network.online = false;
    expect(await a.store.members()).toEqual({ problem: 'offline' });
  },
);

it('moves due dates when the household’s time zone changes', async () => {
  const device = await new Device(user, orgId).open(); // 12:00 in Dubai on the 23rd
  expect(device.store.today()).toBe('2026-12-23');
  device.store.setTimeZone('Pacific/Kiritimati'); // 22:00
  expect(device.store.today()).toBe('2026-12-23');
  device.store.setTimeZone('Pacific/Pago_Pago'); // 21:00 the day before
  expect(device.store.today()).toBe('2026-12-22');
});

it('leaves nothing on the device after sign-out', async () => {
  await phone.store.clearDevice();
  phone.network.online = false;
  await phone.open();
  expect(phone.store.plants()).toEqual([]);
});

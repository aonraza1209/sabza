import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import { openPhotos, type PhotoStore } from '../photos';

// Enough of Supabase Storage to go offline, lose a reply or say no.
const server = new Map<string, Blob>();
let reply: 'ok' | 'offline' | 'lost' | 'refused' = 'ok';
const error = (statusCode: string | undefined) => ({ data: null, error: { status: statusCode && 400, statusCode } }); // prettier-ignore
const client = {
  storage: {
    from: () => ({
      upload: async (path: string, photo: Blob) => {
        if (reply === 'offline') return error(undefined);
        if (reply === 'refused') return error('403');
        if (server.has(path)) return error('409');
        server.set(path, photo);
        return reply === 'lost' ? error(undefined) : { data: { path }, error: null };
      },
      download: async (path: string) =>
        reply === 'ok' && server.has(path)
          ? { data: server.get(path)!, error: null }
          : error(undefined),
    }),
  },
} as any;

let household = 0;
let orgId = '';
const refused = jest.fn();
const open = (userId = 'aon'): PhotoStore =>
  openPhotos({ client, userId, orgId, onRefused: refused, retryDelayMs: 5 });
const jpeg = () => new Blob([new Uint8Array([0xff, 0xd8, 1, 2])], { type: 'image/jpeg' });
const sent = async (photos: PhotoStore) => {
  for (let i = 0; i < 200 && photos.unsent(); i++) await new Promise((r) => setTimeout(r, 5));
  expect(photos.unsent()).toBe(0);
};
beforeEach(() => {
  orgId = `home-${(household += 1)}`;
  reply = 'ok';
  refused.mockClear();
});
afterEach(() => server.clear());

it('keeps a photo taken offline, through a restart, then sends it', async () => {
  reply = 'offline';
  const first = open();
  await first.ready;
  const path = await first.add('ivy', jpeg());
  expect(path).toMatch(new RegExp(`^${orgId}/ivy/[0-9a-f-]{36}\\.jpg$`));
  expect((await first.load(path))?.size).toBe(4);

  const again = open();
  await again.ready;
  expect(again.unsent()).toBe(1);
  expect((await again.load(path))?.size).toBe(4);
  reply = 'ok';
  await sent(again);
  expect(server.has(path)).toBe(true);
  expect(refused).not.toHaveBeenCalled();
});

it('counts a photo as sent when only the reply was lost', async () => {
  reply = 'lost';
  const photos = open();
  await photos.add('ivy', jpeg());
  await sent(photos);
  expect([...server.keys()].filter((path) => path.startsWith(orgId))).toHaveLength(1);
  expect(refused).not.toHaveBeenCalled();
});

it('drops a photo the server refuses, and says so', async () => {
  reply = 'refused';
  const photos = open();
  const path = await photos.add('ivy', jpeg());
  await sent(photos);
  expect(refused).toHaveBeenCalledWith(path);
});

it('shows another device’s photo, then keeps it for offline', async () => {
  const path = `${orgId}/ivy/a.jpg`;
  const photos = open();
  expect(await photos.load(path)).toBeNull(); // not sent yet
  server.set(path, jpeg());
  expect((await photos.load(path))?.size).toBe(4);
  reply = 'offline';
  expect((await open().load(path))?.size).toBe(4);
});

it('leaves no photos on the device after sign-out', async () => {
  const photos = open();
  const path = await photos.add('ivy', jpeg());
  await sent(photos);
  await photos.clear();
  reply = 'offline';
  expect(await open().load(path)).toBeNull();
});

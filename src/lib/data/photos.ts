// Plant photos: kept on this device first, then sent to private storage. Works offline.
import type { SupabaseClient } from '@supabase/supabase-js';
import { photosOf } from './storage';
import { isTemporary } from './sync';

export const PHOTO_BUCKET = 'plant-photos';
const TYPE = 'image/jpeg';

interface Kept {
  bytes: ArrayBuffer;
  /** Not on the server yet. */
  pending: boolean;
}

export interface PhotoOptions {
  client: SupabaseClient;
  userId: string;
  orgId: string;
  /** The server said no for good. The photo has been dropped. */
  onRefused: (path: string) => void;
  retryDelayMs?: number;
}
export type PhotoStore = ReturnType<typeof openPhotos>;

export function openPhotos({
  client,
  userId,
  orgId,
  onRefused,
  retryDelayMs = 2000,
}: PhotoOptions) {
  const disk = photoDisk(photosOf(userId, orgId));
  const kept = new Map<string, Kept>();
  const urls = new Map<string, Promise<string | null>>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let sending: Promise<void> | null = null;
  let failures = 0;
  let closed = false;
  const waiting = () => [...kept].filter(([, photo]) => photo.pending);

  /** Photos waiting from last time the app was open. */
  const ready = disk.pending().then((rows) => {
    for (const [path, photo] of rows) if (!kept.has(path)) kept.set(path, photo);
    void send();
  });

  async function sendAll() {
    clearTimeout(timer);
    for (const [path, photo] of waiting()) {
      const { error } = await client.storage
        .from(PHOTO_BUCKET)
        .upload(path, new Blob([photo.bytes], { type: TYPE }), { contentType: TYPE });
      if (closed) return;
      const status = error ? statusOf(error) : 200;
      // 404: the storage isn't set up yet, so keep the photo rather than lose it.
      if (error && (isTemporary(status) || status === 404)) {
        failures += 1;
        timer = setTimeout(() => void send(), Math.min(retryDelayMs * 2 ** failures, 60_000));
        return;
      }
      // 409: it arrived last time, but the reply was lost.
      if (error && status !== 409) {
        kept.delete(path);
        urls.delete(path);
        onRefused(path);
        await disk.remove(path);
        continue;
      }
      failures = 0;
      kept.set(path, { ...photo, pending: false });
      await disk.save(path, { ...photo, pending: false });
    }
  }
  function send(): Promise<void> {
    sending ??= sendAll().finally(() => {
      sending = null;
      // Added while the others were on their way.
      if (!closed && failures === 0 && waiting().length) void send();
    });
    return sending;
  }

  async function load(path: string): Promise<Blob | null> {
    let photo = kept.get(path) ?? (await disk.read(path));
    if (!photo) {
      const { data } = await client.storage.from(PHOTO_BUCKET).download(path);
      if (!data || closed) return null;
      photo = { bytes: await data.arrayBuffer(), pending: false };
      await disk.save(path, photo);
    }
    kept.set(path, photo);
    return new Blob([photo.bytes], { type: TYPE });
  }

  return {
    ready,
    /** Returns the photo's path at once, for the plant's row. */
    async add(plantId: string, photo: Blob): Promise<string> {
      const path = `${orgId}/${plantId}/${crypto.randomUUID()}.jpg`;
      const entry = { bytes: await photo.arrayBuffer(), pending: true };
      kept.set(path, entry);
      await disk.save(path, entry);
      void send();
      return path;
    },
    load,
    /** An address an <img> can show, or null when the photo can't be reached now. */
    url(path: string): Promise<string | null> {
      let url = urls.get(path);
      if (!url) {
        url = load(path)
          .catch(() => null)
          .then((blob) => {
            if (blob && !closed) return URL.createObjectURL(blob);
            urls.delete(path); // so the next try asks again
            return null;
          });
        urls.set(path, url);
      }
      return url;
    },
    send,
    /** Tries to send a photo now. False when it can't be reached or was refused. */
    async sent(path: string): Promise<boolean> {
      await send(); // may have been under way without this one
      if (kept.get(path)?.pending) await send();
      return kept.get(path)?.pending === false;
    },
    unsent: () => waiting().length,
    /** Removes every photo from this device. */
    async clear() {
      closed = true;
      clearTimeout(timer);
      for (const url of urls.values()) void url.then((u) => u && URL.revokeObjectURL(u));
      kept.clear();
      urls.clear();
      await disk.clear();
    },
  };
}

/** Storage puts the real status in the reply's body and often answers 400 itself. */
function statusOf(error: { status?: number | undefined; statusCode?: string | undefined }): number {
  if ((error as { code?: string }).code === 'InvalidJWT') return 401; // expired login: try again
  return Number(error.statusCode) || error.status || 0;
}

/** A small IndexedDB table. When storage is blocked, photos last until the app is closed. */
function photoDisk(name: string) {
  const open = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('photos');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  async function run<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>) {
    const db = await open;
    if (!db) return undefined;
    return new Promise<T | undefined>((resolve) => {
      try {
        const tx = db.transaction('photos', mode);
        const request = act(tx.objectStore('photos'));
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = tx.onerror = () => resolve(undefined);
      } catch {
        resolve(undefined);
      }
    });
  }
  return {
    read: (path: string) => run<Kept | undefined>('readonly', (s) => s.get(path)),
    save: (path: string, photo: Kept) => run('readwrite', (s) => s.put(photo, path)),
    remove: (path: string) => run('readwrite', (s) => s.delete(path)),
    clear: () => run('readwrite', (s) => s.clear()),
    async pending(): Promise<[string, Kept][]> {
      const paths = (await run('readonly', (s) => s.getAllKeys())) ?? [];
      const rows = (await run<Kept[]>('readonly', (s) => s.getAll())) ?? [];
      return rows.map((row, i): [string, Kept] => [String(paths[i]), row]).filter(([, r]) => r.pending); // prettier-ignore
    },
  };
}

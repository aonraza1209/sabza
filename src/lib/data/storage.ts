// Where a device keeps its copy: IndexedDB, one database per person and household.
import {
  ObservablePersistIndexedDB,
  observablePersistIndexedDB,
} from '@legendapp/state/persist-plugins/indexeddb';
import type { TableName } from './rows';

// Raise this when a table is added, so existing devices create it.
const VERSION = 3;
const TABLES: TableName[] = [
  'plants',
  'fertilisers',
  'care_plans',
  'plant_jobs',
  'care_events',
  'plant_questions',
];

const databaseOf = (userId: string, orgId: string) => `sabza-${userId}-${orgId}`;
export const photosOf = (userId: string, orgId: string) => `sabza-photos-${userId}-${orgId}`;

/** For someone who was removed from a household. Finishes once the app no longer has it open. */
export function forgetHousehold(userId: string, orgId: string) {
  try {
    indexedDB.deleteDatabase(databaseOf(userId, orgId));
    indexedDB.deleteDatabase(photosOf(userId, orgId));
  } catch {
    // Storage is blocked, so nothing was kept.
  }
}

/** The household that is open now, and how to clear its copy on this device. */
let open: { userId: string; orgId: string; clear: () => Promise<void> } | null = null;
export function setOpenHousehold(household: NonNullable<typeof open>): () => void {
  open = household;
  return () => {
    if (open === household) open = null;
  };
}

/** For someone whose login has ended. */
export async function clearHousehold(home: { userId: string; orgId: string } | null) {
  if (!home) return;
  // A database that is open can't be deleted, and logging in again would then wait for it.
  if (open && open.userId === home.userId && open.orgId === home.orgId)
    await open.clear().catch(() => undefined);
  else if (!(await hasUnsent(home.userId, home.orgId))) forgetHousehold(home.userId, home.orgId);
}

/** Whether a household that isn't open has changes or photos that the server doesn't have yet. */
async function hasUnsent(userId: string, orgId: string): Promise<boolean> {
  // The library keeps what is waiting in a row beside each table's own rows.
  const changes = await everyRow(databaseOf(userId, orgId));
  const photos = await everyRow(photosOf(userId, orgId));
  return (
    changes.some((row) => LIBRARY_ROW.test(String(row.id)) && Object.keys(row.pending ?? {}).length > 0) || // prettier-ignore
    photos.some((row) => row.pending === true)
  );
}
const LIBRARY_ROW = /__legend_metadata$/;

type AnyRow = { id?: unknown; pending?: object | boolean | null };
function everyRow(database: string): Promise<AnyRow[]> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(database);
      request.onerror = () => resolve([]);
      request.onsuccess = () => {
        const db = request.result;
        const stores = [...db.objectStoreNames];
        const rows: AnyRow[] = [];
        const done = () => {
          db.close();
          resolve(rows);
        };
        if (!stores.length) return done(); // there was no copy
        const tx = db.transaction(stores, 'readonly');
        for (const name of stores) {
          const all = tx.objectStore(name).getAll();
          all.onsuccess = () => rows.push(...all.result);
        }
        tx.oncomplete = tx.onabort = done;
      };
    } catch {
      resolve([]); // storage is blocked
    }
  });
}

export function deviceStorage(userId: string, orgId: string): ObservablePersistIndexedDB {
  return observablePersistIndexedDB({
    databaseName: databaseOf(userId, orgId),
    version: VERSION,
    tableNames: TABLES,
  });
}

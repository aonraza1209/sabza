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

export function deviceStorage(userId: string, orgId: string): ObservablePersistIndexedDB {
  return observablePersistIndexedDB({
    databaseName: databaseOf(userId, orgId),
    version: VERSION,
    tableNames: TABLES,
  });
}

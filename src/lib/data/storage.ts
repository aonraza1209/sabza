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

export function deviceStorage(userId: string, orgId: string): ObservablePersistIndexedDB {
  return observablePersistIndexedDB({
    databaseName: `sabza-${userId}-${orgId}`,
    version: VERSION,
    tableNames: TABLES,
  });
}

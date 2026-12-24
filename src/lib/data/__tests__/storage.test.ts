import 'fake-indexeddb/auto';
import { expect, it } from '@jest/globals';
import { deviceStorage } from '../storage';

it('adds new tables to a device already in use, and keeps what it holds', async () => {
  await new Promise<void>((done) => {
    const old = indexedDB.open('sabza-aon-home', 1);
    old.onupgradeneeded = () => {
      for (const table of ['plants', 'care_plans', 'plant_jobs', 'care_events'])
        old.result.createObjectStore(table, { keyPath: 'id' });
      old.transaction!.objectStore('plants').put({ id: 'ivy', name: 'Curly ivy' });
    };
    old.onsuccess = () => {
      old.result.close();
      done();
    };
  });
  const storage = deviceStorage('aon', 'home');
  await storage.initialize({} as never);
  expect(storage.getTable('plants', {}, {} as never)).toEqual({
    ivy: { id: 'ivy', name: 'Curly ivy' },
  });
  expect(storage.getTable('fertilisers', {}, {} as never)).toEqual({});
  expect(storage.getTable('plant_questions', {}, {} as never)).toEqual({});
});

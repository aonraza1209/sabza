import type { ImportedPlant } from '@core';
import type { HouseholdStore } from './household';
import { fromDataUrl, toPhoto } from './image';

/** Adds the plants with their schedules, jobs and photos. Returns their ids. */
export async function importPlants(store: HouseholdStore, plants: readonly ImportedPlant[]) {
  const ids: string[] = [];
  for (const { plans, jobs, photo, ...fields } of plants) {
    const id = store.addPlant(fields, undefined, plans);
    ids.push(id);
    for (const job of jobs) store.addJob(id, job);
    const picture = photo && (await toPhoto(fromDataUrl(photo)));
    if (picture) await store.setPhoto(id, picture);
  }
  return ids;
}

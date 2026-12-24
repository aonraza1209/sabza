import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { HouseholdStore, LogCare } from '@/lib/data/household';
import type { CareEventRow } from '@/lib/data/rows';
import { useSay } from '@/ui/Messages';
import { changedWords, checkedWords, loggedWords } from './words';

/** The plant's next soil check, worked out from the log as it is now. */
function nextCheck(store: HouseholdStore, plantId: string) {
  const check = store
    .care()
    .find((i) => i.kind === 'plan' && i.plantId === plantId && i.taskType === 'water');
  return check?.kind === 'plan' ? check.next.dueOn : null;
}

/** Logs care, then says what happens next, with Undo. Hands back the same Undo. */
export function useLogCare() {
  const store = useHousehold();
  const say = useSay();
  return (care: LogCare) => {
    const id = store.logCare(care);
    const entry = store.log(care.plantId).find((e) => e.id === id)!;
    const plant = store.plants().find((p) => p.id === care.plantId);
    const next = nextCheck(store, care.plantId);
    const own = entry.task_type === 'job' ? null : store.ownName(entry);
    const undo = () => store.removeEvent(id);
    say(loggedWords(plant?.name ?? 'Plant', entry, next, store.today(), own), undo);
    return undo;
  };
}

/** Logs the same soil check for several plants at once, with one Undo for all of them. */
export function useLogChecks() {
  const store = useHousehold();
  const say = useSay();
  const logCare = useLogCare();
  return (
    checks: readonly { plantId: string; planId: string }[],
    outcome: 'done' | 'still_wet',
  ) => {
    const [first] = checks;
    if (checks.length === 1 && first) return void logCare({ ...first, outcome });
    const ids = checks.map((check) => store.logCare({ ...check, outcome }));
    say(checkedWords(ids.length, outcome), () => ids.forEach((id) => store.removeEvent(id)));
  };
}

/** Changes or deletes an entry in the log, then says so, with Undo. */
export function useChangeEntry() {
  const store = useHousehold();
  const say = useSay();
  const tell = (what: 'updated' | 'deleted', entry: CareEventRow, undo: () => void) => {
    // Only a soil check moves the next one.
    const next = entry.task_type === 'water' ? nextCheck(store, entry.plant_id) : null;
    say(changedWords(what, entry, next, store.today()), undo);
  };
  return {
    update: (entry: CareEventRow, change: Parameters<HouseholdStore['updateEvent']>[1]) => {
      const undo = store.updateEvent(entry.id, change);
      tell('updated', store.log().find((e) => e.id === entry.id) ?? entry, undo);
    },
    remove: (entry: CareEventRow) => {
      store.removeEvent(entry.id);
      tell('deleted', entry, () => store.restoreEvent(entry.id));
    },
  };
}

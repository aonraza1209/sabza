import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { LogCare } from '@/lib/data/household';
import { useSay } from '@/ui/Messages';
import { checkedWords, loggedWords } from './words';

/** Logs care, then says what happens next, with Undo. Hands back the same Undo. */
export function useLogCare() {
  const store = useHousehold();
  const say = useSay();
  return (care: LogCare) => {
    const id = store.logCare(care);
    const entry = store.log(care.plantId).find((e) => e.id === id)!;
    const plant = store.plants().find((p) => p.id === care.plantId);
    const check = store
      .care()
      .find((i) => i.kind === 'plan' && i.plantId === care.plantId && i.taskType === 'water');
    const next = check?.kind === 'plan' ? check.next.dueOn : null;
    const own = store.plansOf(care.plantId).find((p) => p.id === entry.care_plan_id)?.custom_label;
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

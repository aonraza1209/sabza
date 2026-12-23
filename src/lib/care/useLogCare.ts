import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { LogCare } from '@/lib/data/household';
import { useSay } from '@/ui/Messages';
import { loggedWords } from './words';

/** Logs care, then says what happens next, with Undo. */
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
    say(loggedWords(plant?.name ?? 'Plant', entry, next, store.today(), own), () =>
      store.removeEvent(id),
    );
  };
}

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useHousehold } from './HouseholdProvider';

const CHECK_EVERY_MS = 60_000;

/** Today in the household's time zone. Redraws the screen when the day changes while it is open. */
export function useToday(): string {
  const store = useHousehold();
  const [today, setToday] = useState(store.today);
  useEffect(() => {
    const check = () => setToday(store.today());
    const timer = setInterval(check, CHECK_EVERY_MS);
    const app = AppState.addEventListener('change', check);
    return () => {
      clearInterval(timer);
      app.remove();
    };
  }, [store]);
  return today;
}

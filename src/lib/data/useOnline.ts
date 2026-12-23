import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

const web = Platform.OS === 'web';

function listen(changed: () => void) {
  if (!web) return () => undefined;
  window.addEventListener('online', changed);
  window.addEventListener('offline', changed);
  return () => {
    window.removeEventListener('online', changed);
    window.removeEventListener('offline', changed);
  };
}

/** False when the device says it has no connection. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    listen,
    () => !web || navigator.onLine,
    () => true,
  );
}

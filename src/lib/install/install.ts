// Keeps the browser's offer to install Sabza until someone wants it, and registers the service
// worker that opens the app without a connection. Web only: elsewhere none of this runs.
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { isPhone, wayToInstall, type Way } from './way';

/** Chrome, Edge and Samsung Internet have this event. Safari and Firefox don't. */
interface InstallOffer extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let offer: InstallOffer | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

const web = Platform.OS === 'web' && typeof window !== 'undefined' && 'matchMedia' in window;

// At once, not in a component: the browser makes its offer only once per visit.
if (web) {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    offer = event as InstallOffer;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    offer = null;
    installed = true;
    changed();
  });
}

function way(): Way {
  if (!web || installed) return 'installed';
  return wayToInstall({
    userAgent: navigator.userAgent,
    touchPoints: navigator.maxTouchPoints,
    standalone:
      matchMedia('(display-mode: standalone)').matches ||
      (navigator as { standalone?: boolean }).standalone === true,
    canAsk: offer !== null,
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useWayToInstall = (): Way => useSyncExternalStore(subscribe, way, () => 'installed');
export const onPhone = () => web && isPhone(navigator.userAgent, navigator.maxTouchPoints);

/** Lets the browser ask. True when the answer was yes. An offer works only once. */
export async function askToInstall(): Promise<boolean> {
  const asking = offer;
  if (!asking) return false;
  try {
    return (await asking.prompt()).outcome === 'accepted';
  } catch {
    return false;
  } finally {
    offer = null;
    changed();
  }
}

export function openWithoutConnection() {
  if (!web || __DEV__ || !('serviceWorker' in navigator)) return;
  // Without it Sabza still works, but needs a connection to open.
  navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}

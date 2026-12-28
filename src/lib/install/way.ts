// How Sabza gets onto this device's home screen. Every browser has its own way.
export interface Device {
  userAgent: string;
  /** iPads call themselves Macs, but no Mac has a touch screen. */
  touchPoints: number;
  /** Opened from its icon, so it is installed already. */
  standalone: boolean;
  /** The browser has offered to ask the question itself. */
  canAsk: boolean;
}
/** `ask`: a button does it. `apple` and `android`: steps to follow. `elsewhere`: a computer. */
export type Way = 'installed' | 'ask' | 'apple' | 'android' | 'elsewhere';

export function wayToInstall({ userAgent, touchPoints, standalone, canAsk }: Device): Way {
  if (standalone) return 'installed';
  if (canAsk) return 'ask';
  if (/iPhone|iPad|iPod/.test(userAgent)) return 'apple';
  if (/Macintosh/.test(userAgent) && touchPoints > 1) return 'apple';
  if (/Android/.test(userAgent)) return 'android';
  return 'elsewhere';
}

export const isPhone = (userAgent: string, touchPoints: number) =>
  ['apple', 'android'].includes(wayToInstall({ userAgent, touchPoints, standalone: false, canAsk: false })); // prettier-ignore

export const STEPS: Record<'apple' | 'android', readonly string[]> = {
  apple: [
    'Tap Share. If you don’t see it, first tap the menu button beside the address: three dots or three lines.',
    'Choose “Add to Home Screen”. It can be further down the list.',
    'Leave “Open as Web App” on, and tap Add.',
    'Open Sabza from its new icon and log in once more.',
  ],
  android: [
    'Open your browser’s menu: three dots, or three lines.',
    'Choose “Install” or “Add to Home screen”. In some versions it is inside “Install and create shortcut”.',
    'Confirm, then open Sabza from its new icon.',
  ],
};

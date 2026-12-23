import { createElement } from 'react';
import { Platform } from 'react-native';

// Line icons from design/tracker/index.html, on a 24 px grid.
const PATHS = {
  leaf: 'M12 21v-9M12 12C12 7 8 5 3 5c0 5 3 8 9 8M12 10c0-4 3-6 9-6 0 5-3 8-9 8',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z',
  plus: 'M12 5v14M5 12h14',
  back: 'M19 12H5M11 6l-6 6 6 6',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  warn: 'M12 8v5M12 17h.01M12 3l10 18H2z',
} as const;
export type IconName = keyof typeof PATHS;

interface Props {
  name: IconName;
  color: string;
  size?: number;
  thin?: boolean;
  filled?: boolean;
}

/** Decorative: always put words next to it. Drawn with SVG on the web, blank on native for now. */
export function Icon({ name, color, size = 20, thin = false, filled = false }: Props) {
  if (Platform.OS !== 'web') return null;
  return createElement(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: filled ? color : 'none',
      stroke: color,
      strokeWidth: thin ? 1.2 : 2,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
      style: { flex: 'none' },
    },
    createElement('path', { d: PATHS[name] }),
  );
}

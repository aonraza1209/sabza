// Design tokens, mirrored from DESIGN.md (frozen). Change them there first.
// Components read colours only from here: no raw hex values in screens.
export const palette = {
  light: {
    bg: '#FFFFFF',
    surface: '#EEF5EC',
    text: '#11261C',
    muted: '#4C6256',
    line: '#D3E0D3',
    field: '#85998B',
    primary: '#17663F',
    onPrimary: '#FFFFFF',
    water: '#0B6A94',
    warning: '#8A4B00',
    danger: '#B3261E',
    dangerSurface: '#FDEAE7',
    glass: '#FFFFFFE6', // 90%
    sheet: '#FFFFFFF0', // 94%
    solid: '#FFFFFF', // glass, where blur isn't supported
  },
  dark: {
    bg: '#0C1A14',
    surface: '#15281F',
    text: '#EAF3EA',
    muted: '#A9BFB1',
    line: '#2A4236',
    field: '#5D7A69',
    primary: '#D9EC7A',
    onPrimary: '#11261C',
    water: '#7FCDF0',
    warning: '#FFC987',
    danger: '#FFB1A6',
    dangerSurface: '#3C1C18',
    glass: '#12241CE6',
    sheet: '#12241CF0',
    solid: '#15281F',
  },
} as const;

/** The green band and the current place look the same in both themes. */
export const brand = {
  deep: '#113C2B',
  deepRaised: '#1B5139',
  onDeep: '#F2F8EF',
  onDeepMuted: '#CFE2D3',
  lime: '#D9EC7A',
  onLime: '#11261C',
  scrim: '#0C1A1480', // behind a sheet, 50%
} as const;

export type ThemeColors = Record<keyof (typeof palette)['light'], string>;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 14, sheet: 22, full: 999 } as const;
export const type = { small: 14, body: 16, heading: 20, title: 32, titleWide: 44 } as const;
export const breakpoint = { phone: 600, wide: 860, twoColumn: 1160 } as const;
/** The floating bars: how tall, and how far the bottom one floats from the edge. */
export const bar = { height: 64, gap: 16 } as const;
export const contentWidth = 1180;
/** Milliseconds. One easing everywhere. */
export const motion = {
  ease: 'cubic-bezier(.22, 1, .36, 1)',
  enter: 500,
  lift: 300,
  fill: 800,
  close: 500,
} as const;
export const minTapTarget = 44;

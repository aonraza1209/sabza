import { bar, breakpoint, contentWidth, space } from './tokens';

/** Space at each side, so content lines up with the bars and stops at the widest it should be. */
export const sideOf = (width: number) =>
  width < breakpoint.wide ? space.md : Math.max(space.lg, (width - contentWidth) / 2);

/** Photos across the screen on phones and small tablets. A few plants get bigger ones. */
export const photosAcross = (width: number, plants: number) =>
  width <= breakpoint.phone && plants <= 4 ? 2 : Math.max(3, Math.floor(width / 140));

/** How far from the bottom things must stay to clear the floating bar. */
export const clearOfBar = (width: number, inset: number) =>
  inset + (width < breakpoint.wide ? bar.height + bar.gap : 0);

import { bar, breakpoint, contentWidth, space } from './tokens';

/** Space at each side, so content lines up with the bars and stops at the widest it should be. */
export const sideOf = (width: number) =>
  width < breakpoint.wide ? space.md : Math.max(space.lg, (width - contentWidth) / 2);

/** How far from the bottom things must stay to clear the floating bar. */
export const clearOfBar = (width: number, inset: number) =>
  inset + (width < breakpoint.wide ? bar.height + bar.gap : 0);

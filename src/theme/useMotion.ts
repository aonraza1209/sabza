// Every movement in the app. With reduced motion on, nothing moves.
import { useSyncExternalStore } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { motion } from './tokens';

const web = Platform.OS === 'web';
const QUERY = '(prefers-reduced-motion: reduce)';

function listen(changed: () => void) {
  if (!web) return () => undefined;
  const query = window.matchMedia(QUERY);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}

/** Web only for now: other platforms stay still until they are built. */
export function useStill(): boolean {
  return useSyncExternalStore(
    listen,
    () => !web || window.matchMedia(QUERY).matches,
    () => true,
  );
}

const from = (y: number) => ({
  animationKeyframes: {
    from: { opacity: 0, transform: [{ translateY: y }] },
    to: { opacity: 1, transform: [{ translateY: 0 }] },
  },
  animationDuration: `${motion.enter}ms`,
  animationTimingFunction: motion.ease,
});
/** CSS that React Native's types don't know. */
export const css = (style: object) => (web ? style : {}) as object;
export const eased = (property: string, ms: number, delay = 0) =>
  css({
    transitionProperty: property,
    transitionDuration: `${ms}ms`,
    transitionTimingFunction: motion.ease,
    transitionDelay: `${delay}ms`,
  });

const moves = StyleSheet.create({
  enter: css(from(8)),
  rise: css(from(40)),
  rest: eased('transform', motion.lift),
  lifted: { transform: [{ translateY: -3 }] },
});

export function useMotion() {
  const still = useStill();
  return {
    still,
    /** A page appearing. */
    enter: still ? undefined : moves.enter,
    /** A sheet or message coming up. */
    rise: still ? undefined : moves.rise,
    /** A card under the mouse. */
    lift: (hovered: boolean) => (still ? undefined : [moves.rest, hovered && moves.lifted]),
  };
}

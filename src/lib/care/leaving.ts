// A task that was just marked done stays in the list for a moment, so its row can close.
import type { CareItem } from '@core';
import { useState } from 'react';
import { motion } from '@/theme/tokens';
import { useStill } from '@/theme/useMotion';

/** `filled`: the drop fills first. `closing`: the row closes straight away. */
export type Leaving = 'filled' | 'closing';
export interface Gone<How = Leaving> {
  item: CareItem;
  /** Where it was in the list. */
  at: number;
  how: How;
}
export interface Row<How = Leaving> {
  item: CareItem;
  leaving?: How;
}

export const keyOf = (item: CareItem) => (item.kind === 'job' ? item.jobId : item.planId);

/** The list, with rows that are on their way out still in their places. */
export function withLeaving<How>(
  items: readonly CareItem[],
  gone: readonly Gone<How>[],
): Row<How>[] {
  const rows: Row<How>[] = items.map((item) => ({ item }));
  const here = new Set(items.map(keyOf));
  for (const { item, at, how } of [...gone].sort((a, b) => a.at - b.at))
    // One that is due again came back with Undo.
    if (!here.has(keyOf(item))) rows.splice(at, 0, { item, leaving: how });
  return rows;
}

export function useLeaving() {
  const still = useStill();
  const [gone, setGone] = useState<readonly Gone[]>([]);
  const leave = (entry: Gone) => {
    if (still) return;
    setGone((all) => [...all.filter((g) => keyOf(g.item) !== keyOf(entry.item)), entry]);
    setTimeout(
      () => setGone((all) => all.filter((g) => g !== entry)),
      motion.close + (entry.how === 'filled' ? motion.fill : 0),
    );
  };
  return { gone, leave };
}

import {
  getPathLinkLevel,
  layoutSeedForLevel,
  PATH_LINK_LEVEL_COUNT,
  type TPathLinkLevel,
} from '../pathLinkLogic';

export type TPathLinkRunCache = Map<number, TPathLinkLevel>;

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/** Build order: current stage first, then forward, then fill the rest. */
export function pathLinkBakeOrder(priorityLevel: number): number[] {
  const order: number[] = [];
  const seen = new Set<number>();
  const add = (n: number) => {
    if (n < 1 || n > PATH_LINK_LEVEL_COUNT || seen.has(n)) return;
    seen.add(n);
    order.push(n);
  };
  add(priorityLevel);
  for (let d = 1; d <= PATH_LINK_LEVEL_COUNT; d += 1) {
    add(priorityLevel + d);
    add(priorityLevel - d);
  }
  return order;
}

export function buildPathLinkLevel(
  levelNumber: number,
  levelSeeds: number[],
  useRandomLayouts: boolean,
): TPathLinkLevel {
  const layout = useRandomLayouts ? layoutSeedForLevel(levelSeeds, levelNumber) : undefined;
  return getPathLinkLevel(levelNumber, layout);
}

export function initialPathLinkRunCache(
  levelSeeds: number[],
  useRandomLayouts: boolean,
): TPathLinkRunCache {
  const cache: TPathLinkRunCache = new Map();
  for (let n = 1; n <= Math.min(2, PATH_LINK_LEVEL_COUNT); n += 1) {
    cache.set(n, buildPathLinkLevel(n, levelSeeds, useRandomLayouts));
  }
  return cache;
}

/**
 * Fill `cache` for one run. Yields to the JS event loop between levels so gameplay stays responsive.
 * Stops when `isCancelled()` returns true.
 */
export async function bakePathLinkRunInto(
  cache: TPathLinkRunCache,
  levelSeeds: number[],
  useRandomLayouts: boolean,
  priorityLevel: number,
  isCancelled: () => boolean,
): Promise<void> {
  const order = pathLinkBakeOrder(priorityLevel);
  for (const n of order) {
    if (isCancelled()) return;
    if (cache.has(n)) continue;
    cache.set(n, buildPathLinkLevel(n, levelSeeds, useRandomLayouts));
    await yieldToUi();
  }
}
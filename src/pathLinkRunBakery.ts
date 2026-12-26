import {
  getPathLinkLevel,
  layoutSeedForLevel,
  PATH_LINK_LEVEL_COUNT,
  type TPathLinkLevel,
} from '../pathLinkLogic';

export type TPathLinkRunCache = Map<number, TPathLinkLevel>;

const BAKE_IDLE_MS = 120;

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Build order: current stage first, then forward, then backward. */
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

function hasMissingThrough(cache: TPathLinkRunCache, throughLevel: number): boolean {
  for (let n = 1; n <= throughLevel; n += 1) {
    if (!cache.has(n)) return true;
  }
  return false;
}

/**
 * Bake at most `maxNew` missing stages up to `throughLevel`, honoring `priorityLevel` order.
 * Returns true if more stages in that range are still missing.
 */
export async function bakePathLinkLevels(
  cache: TPathLinkRunCache,
  levelSeeds: number[],
  useRandomLayouts: boolean,
  priorityLevel: number,
  throughLevel: number,
  maxNew: number,
  isCancelled: () => boolean,
): Promise<boolean> {
  const cap = Math.min(PATH_LINK_LEVEL_COUNT, Math.max(1, throughLevel));
  const order = pathLinkBakeOrder(priorityLevel).filter((n) => n <= cap);
  let added = 0;

  for (const n of order) {
    if (isCancelled()) return false;
    if (cache.has(n)) continue;
    cache.set(n, buildPathLinkLevel(n, levelSeeds, useRandomLayouts));
    added += 1;
    await yieldToUi();
    if (added >= maxNew) {
      return hasMissingThrough(cache, cap);
    }
  }

  return hasMissingThrough(cache, cap);
}

/** Slow background fill for stages above the playable window (one stage per idle slice). */
export async function bakePathLinkRunInto(
  cache: TPathLinkRunCache,
  levelSeeds: number[],
  useRandomLayouts: boolean,
  priorityLevel: number,
  isCancelled: () => boolean,
): Promise<void> {
  const startFrom = Math.min(PATH_LINK_LEVEL_COUNT, priorityLevel + 2);
  for (let n = startFrom; n <= PATH_LINK_LEVEL_COUNT; n += 1) {
    if (isCancelled()) return;
    if (cache.has(n)) continue;
    cache.set(n, buildPathLinkLevel(n, levelSeeds, useRandomLayouts));
    await sleep(BAKE_IDLE_MS);
  }
}
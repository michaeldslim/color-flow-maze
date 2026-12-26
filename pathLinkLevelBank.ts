import bankJson from './assets/pathLink/levelBank.json';
import type { TPathLinkCheckpoint, TGridPos, TPathLinkLevel } from './pathLinkLogic';

export const PATH_LINK_BANK_VERSION = 1;
export const PATH_LINK_VARIANTS_PER_LEVEL = 24;

export type TPathLinkLevelSpec = {
  rows: number;
  cols: number;
  playable: boolean[][];
  checkpoints: TPathLinkCheckpoint[];
  requireFullBoard: boolean;
  demoPath?: TGridPos[];
};

export type TPathLinkLevelBank = {
  version: number;
  variantsPerLevel: number;
  levels: Record<string, TPathLinkLevelSpec[]>;
};

const bank = bankJson as TPathLinkLevelBank;

export function pathLinkVariantIndex(levelNumber: number, layoutSeed: number, poolSize: number): number {
  if (poolSize <= 1) return 0;
  const mix = ((layoutSeed >>> 0) ^ (levelNumber * 0x85ebca6b)) >>> 0;
  return mix % poolSize;
}

export function levelPool(levelNumber: number): TPathLinkLevelSpec[] {
  const pool = bank.levels[String(levelNumber)];
  if (!pool?.length) {
    throw new Error(`Path Link level bank missing layouts for level ${levelNumber}`);
  }
  return pool;
}

export function materializePathLinkLevel(levelNumber: number, spec: TPathLinkLevelSpec): TPathLinkLevel {
  if (!spec?.checkpoints?.length || !spec.playable?.length) {
    throw new Error(`Path Link bank: invalid spec for level ${levelNumber}`);
  }
  return { ...spec, levelNumber };
}

/** O(1) load — no procedural generation on device. */
export function pathLinkLevelFromBank(levelNumber: number, layoutSeed: number): TPathLinkLevel {
  const pool = levelPool(levelNumber);
  const idx = pathLinkVariantIndex(levelNumber, layoutSeed, pool.length);
  return materializePathLinkLevel(levelNumber, pool[idx]);
}

/** Default / test layout (first variant — matches former verified seed layout). */
export function pathLinkDefaultBankLevel(levelNumber: number): TPathLinkLevel {
  const pool = levelPool(levelNumber);
  return materializePathLinkLevel(levelNumber, pool[0]);
}

export function assertPathLinkBankCovers(maxLevel: number): void {
  for (let n = 3; n <= maxLevel; n += 1) {
    const pool = bank.levels[String(n)];
    if (!pool?.length) {
      throw new Error(`Path Link bank: level ${n} has no variants`);
    }
  }
}
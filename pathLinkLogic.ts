import { createSeededRng, randomIntWithRng } from './gameLogic';

export { generatePathLinkLevel } from './pathLinkGeneration';

export type TGridPos = { row: number; col: number };

export type TPathLinkCheckpoint = TGridPos & { order: number };

export type TPathLinkLevel = {
  levelNumber: number;
  rows: number;
  cols: number;
  /** true = cell may be stepped on */
  playable: boolean[][];
  checkpoints: TPathLinkCheckpoint[];
  /** If true, every playable cell must be on the path before clearing (after all numbers). */
  requireFullBoard: boolean;
  /** When set, used for demo playback (must be a valid clear route). */
  demoPath?: TGridPos[];
};

export type TExtendPathResult =
  | { ok: true; path: TGridPos[]; highestOrderReached: number; won: boolean }
  | { ok: false; reason: 'not_playable' | 'not_adjacent' | 'revisit' | 'wrong_checkpoint' | 'must_start_at_one' };

const posKey = (p: TGridPos) => `${p.row},${p.col}`;

const PATH_LINK_DIRS: TGridPos[] = [
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
];

export function getCheckpointOrder(level: TPathLinkLevel, pos: TGridPos): number | null {
  const hit = level.checkpoints.find((c) => c.row === pos.row && c.col === pos.col);
  return hit?.order ?? null;
}

export function maxCheckpointOrder(level: TPathLinkLevel): number {
  return level.checkpoints.reduce((max, c) => Math.max(max, c.order), 0);
}

export function countPlayableCells(level: TPathLinkLevel): number {
  return level.playable.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
}

export function isAdjacent(a: TGridPos, b: TGridPos): boolean {
  const dr = Math.abs(a.row - b.row);
  const dc = Math.abs(a.col - b.col);
  return dr + dc === 1;
}

export function highestOrderOnPath(level: TPathLinkLevel, path: TGridPos[]): number {
  let highest = 0;
  for (const pos of path) {
    const order = getCheckpointOrder(level, pos);
    if (order !== null && order > highest) highest = order;
  }
  return highest;
}

export function tryExtendPath(
  level: TPathLinkLevel,
  path: TGridPos[],
  next: TGridPos,
): TExtendPathResult {
  if (!level.playable[next.row]?.[next.col]) {
    return { ok: false, reason: 'not_playable' };
  }

  const orderAtNext = getCheckpointOrder(level, next);

  if (path.length === 0) {
    if (orderAtNext !== 1) return { ok: false, reason: 'must_start_at_one' };
    const newPath = [next];
    const won = isPathLinkWin(level, newPath, 1);
    return { ok: true, path: newPath, highestOrderReached: 1, won };
  }

  const last = path[path.length - 1];
  if (!isAdjacent(last, next)) return { ok: false, reason: 'not_adjacent' };

  if (path.length >= 2) {
    const prev = path[path.length - 2];
    if (prev.row === next.row && prev.col === next.col) {
      const shrunk = path.slice(0, -1);
      const highest = highestOrderOnPath(level, shrunk);
      return { ok: true, path: shrunk, highestOrderReached: highest, won: false };
    }
  }

  const revisitIndex = path.findIndex((p) => p.row === next.row && p.col === next.col);
  if (revisitIndex >= 0) {
    const truncated = path.slice(0, revisitIndex + 1);
    const highest = highestOrderOnPath(level, truncated);
    return { ok: true, path: truncated, highestOrderReached: highest, won: false };
  }

  const highest = highestOrderOnPath(level, path);
  if (orderAtNext !== null && orderAtNext !== highest + 1) {
    return { ok: false, reason: 'wrong_checkpoint' };
  }

  const maxOrder = maxCheckpointOrder(level);
  if (
    level.requireFullBoard &&
    orderAtNext !== null &&
    orderAtNext === maxOrder &&
    path.length + 1 < countPlayableCells(level)
  ) {
    return { ok: false, reason: 'wrong_checkpoint' };
  }

  const newPath = [...path, next];
  const newHighest = orderAtNext !== null ? orderAtNext : highest;
  const won = isPathLinkWin(level, newPath, newHighest);
  return { ok: true, path: newPath, highestOrderReached: newHighest, won };
}

export function isPathLinkWin(level: TPathLinkLevel, path: TGridPos[], highestOrderReached: number): boolean {
  const maxOrder = maxCheckpointOrder(level);
  if (highestOrderReached !== maxOrder) return false;
  if (level.requireFullBoard) {
    if (path.length !== countPlayableCells(level)) return false;
    const last = path[path.length - 1];
    if (!last || getCheckpointOrder(level, last) !== maxOrder) return false;
    return true;
  }
  return true;
}

export function pathLinkGridMetrics(
  boardSize: number,
  rows: number,
  cols: number,
  padding: number,
): { inner: number; cellW: number; cellH: number } {
  const inner = boardSize - padding * 2;
  const cellW = cols > 0 ? inner / cols : inner;
  const cellH = rows > 0 ? inner / rows : inner;
  return { inner, cellW, cellH };
}

export function cellFromPoint(
  localX: number,
  localY: number,
  boardSize: number,
  rows: number,
  cols: number,
  padding: number,
): TGridPos | null {
  const { inner, cellW, cellH } = pathLinkGridMetrics(boardSize, rows, cols, padding);
  if (inner <= 0) return null;
  const x = localX - padding;
  const y = localY - padding;
  if (x < 0 || y < 0 || x >= inner || y >= inner) return null;
  const col = Math.floor(x / cellW);
  const row = Math.floor(y / cellH);
  if (row < 0 || row >= rows || col < 0 || col >= cols) return null;
  return { row, col };
}

function levelFromMap(rows: string[], requireFullBoard: boolean): Omit<TPathLinkLevel, 'levelNumber'> {
  const gridRows = rows.length;
  const gridCols = rows[0]?.length ?? 0;
  const playable: boolean[][] = [];
  const checkpoints: TPathLinkCheckpoint[] = [];

  for (let r = 0; r < gridRows; r += 1) {
    const line = rows[r] ?? '';
    const row: boolean[] = [];
    for (let c = 0; c < gridCols; c += 1) {
      const ch = line[c] ?? '#';
      if (ch === '#' || ch === ' ') {
        row.push(false);
      } else if (ch >= '1' && ch <= '9') {
        row.push(true);
        checkpoints.push({ row: r, col: c, order: Number(ch) });
      } else {
        row.push(true);
      }
    }
    playable.push(row);
  }

  checkpoints.sort((a, b) => a.order - b.order);
  return { rows: gridRows, cols: gridCols, playable, checkpoints, requireFullBoard };
}

function loadPathLinkLevelFromBank(levelNumber: number, layoutSeed?: number): TPathLinkLevel {
  const bank = require('./pathLinkLevelBank') as typeof import('./pathLinkLevelBank');
  return layoutSeed !== undefined
    ? bank.pathLinkLevelFromBank(levelNumber, layoutSeed)
    : bank.pathLinkDefaultBankLevel(levelNumber);
}

function flattenPlayable(playable: boolean[][]): TGridPos[] {
  const cells: TGridPos[] = [];
  for (let r = 0; r < playable.length; r += 1) {
    for (let c = 0; c < (playable[r]?.length ?? 0); c += 1) {
      if (playable[r][c]) cells.push({ row: r, col: c });
    }
  }
  return cells;
}

const BLUEPRINT_MAPS: { rows: string[]; requireFullBoard: boolean }[] = [
  {
    requireFullBoard: false,
    rows: ['1..2', '....', '....', '3..4'],
  },
  {
    requireFullBoard: false,
    rows: ['1...', '....', '...2', '....', '3...'],
  },
  {
    requireFullBoard: true,
    rows: ['1..#..', '.#....', '...2..', '##.###', '..3...', '4..#..'],
  },
  {
    requireFullBoard: true,
    rows: ['1.##..', '.##..2', '......', '..##..', '.##..3', '....4.'],
  },
  {
    requireFullBoard: true,
    rows: ['1.#...', '.##...', '...2..', '..####', '...3..', '....4.'],
  },
  {
    requireFullBoard: true,
    rows: ['1..#..', '.#....', '...2..', '.#.#..', '..3...', '4.#.5'],
  },
  {
    requireFullBoard: true,
    rows: ['1.....', '.###..', '.#..2.', '.###..', '...3..', '.###..', '4....5'],
  },
];

const HANDCRAFTED_COUNT = BLUEPRINT_MAPS.length;
export const PATH_LINK_GENERATED_START = HANDCRAFTED_COUNT + 1;
export const PATH_LINK_LEVEL_COUNT = 16;

const PATH_LINK_VERIFIED_LAYOUT_SEEDS: Record<number, number> = {
  3: 0x1e3a103,
  4: 0x1e3a104,
  5: 0x7a9e120,
  6: 0x7a9e120,
  7: 0x1e3a107,
  8: 0x5da6cdc8,
  9: 0xa6058dea,
  10: 0x07dc0b51,
  11: 0x607f3af3,
  12: 0x5b1e40bb,
  13: 0xa4cc2e65,
  14: 0x8efe6275,
  15: 0x402fa93a,
  16: 0xdea9c4d1,
};

function handcraftedPathLinkLevel(levelNumber: number): TPathLinkLevel {
  const spec = BLUEPRINT_MAPS[levelNumber - 1] ?? BLUEPRINT_MAPS[0];
  return { ...levelFromMap(spec.rows, spec.requireFullBoard), levelNumber };
}

/** @deprecated Runtime uses JSON bank; kept for level-bank regeneration script. */
export function generatePathLinkLevelForRun(levelNumber: number, runSeed: number): TPathLinkLevel {
  const n = Math.max(1, Math.min(levelNumber, PATH_LINK_LEVEL_COUNT));
  if (n <= 2) return handcraftedPathLinkLevel(n);
  return loadPathLinkLevelFromBank(n, runSeed >>> 0);
}

/**
 * @param layoutSeed When set (e.g. from a new-game run), level 3+ uses random maze generation.
 *                   Omit for the default verified layouts (tests, first-time tutorial path).
 */
/** Index in `levelSeeds` for the layout used by level `currentLevelNumber + 1`. */
export function runLayoutSeedIndex(currentLevelNumber: number): number {
  return currentLevelNumber;
}

/** Layout seed for a run stage (used with bundled JSON bank). */
export function layoutSeedForLevel(levelSeeds: number[], levelNumber: number): number {
  const direct = levelSeeds[levelNumber - 1];
  if (direct !== undefined) return direct;
  const base = levelSeeds[0] ?? 0xc0ffeed;
  return (base ^ (levelNumber * 0x9e3779b9)) >>> 0;
}

export function composeRunLayoutSeed(levelIndex: number, entropy?: number): number {
  const e = entropy ?? (Date.now() >>> 0);
  return (e ^ (levelIndex * 9973)) >>> 0;
}

/** Deterministic per-run layout seeds (same course on resume; no generation at stage transition). */
export function expandRunLayoutSeeds(baseSeed: number, existing?: number[]): number[] {
  const base = baseSeed >>> 0;
  const seeds: number[] = [base];
  for (let i = 1; i < PATH_LINK_LEVEL_COUNT; i += 1) {
    const prior = existing?.[i];
    seeds[i] = prior !== undefined ? prior : composeRunLayoutSeed(i, base);
  }
  return seeds;
}

export function levelSeedsWithSlot(levelSeeds: number[], levelIndex: number, entropy?: number): number[] {
  if (levelSeeds[levelIndex] !== undefined) return levelSeeds;
  const next = levelSeeds.slice();
  next[levelIndex] = composeRunLayoutSeed(levelIndex, entropy ?? levelSeeds[0]);
  return next;
}

export function getPathLinkLevel(levelNumber: number, layoutSeed?: number): TPathLinkLevel {
  const n = Math.max(1, Math.min(levelNumber, PATH_LINK_LEVEL_COUNT));
  if (n <= 2) return handcraftedPathLinkLevel(n);
  return loadPathLinkLevelFromBank(n, layoutSeed);
}

export function pathKeys(path: TGridPos[]): Set<string> {
  return new Set(path.map(posKey));
}

function playableNeighbors(level: TPathLinkLevel, pos: TGridPos): TGridPos[] {
  const out: TGridPos[] = [];
  for (const d of PATH_LINK_DIRS) {
    const nr = pos.row + d.row;
    const nc = pos.col + d.col;
    if (level.playable[nr]?.[nc]) out.push({ row: nr, col: nc });
  }
  return out;
}

function sortExtensionCandidates(level: TPathLinkLevel, path: TGridPos[], cells: TGridPos[]): TGridPos[] {
  const highest = highestOrderOnPath(level, path);
  const nextOrder = highest + 1;
  return [...cells].sort((a, b) => {
    const oa = getCheckpointOrder(level, a);
    const ob = getCheckpointOrder(level, b);
    const aNext = oa === nextOrder ? 1 : 0;
    const bNext = ob === nextOrder ? 1 : 0;
    if (aNext !== bNext) return bNext - aNext;
    if (oa !== null && ob === null) return -1;
    if (ob !== null && oa === null) return 1;
    return 0;
  });
}

function replayPathOnLevel(
  level: TPathLinkLevel,
  candidate: TGridPos[],
): { ok: true; path: TGridPos[]; won: boolean } | { ok: false } {
  let path: TGridPos[] = [];
  for (const step of candidate) {
    const attempt = tryExtendPath(level, path, step);
    if (!attempt.ok) return { ok: false };
    path = attempt.path;
    if (attempt.won) return { ok: true, path, won: true };
  }
  return { ok: true, path, won: false };
}

function isValidSolutionPath(level: TPathLinkLevel, candidate: TGridPos[]): boolean {
  const replay = replayPathOnLevel(level, candidate);
  if (!replay.ok || !replay.won) return false;
  const highest = highestOrderOnPath(level, replay.path);
  return isPathLinkWin(level, replay.path, highest);
}

/** Whether saved taps still apply to this board (e.g. after a layout seed change). */
export function isReplayablePathPrefix(level: TPathLinkLevel, candidate: TGridPos[]): boolean {
  return replayPathOnLevel(level, candidate).ok;
}

/** Re-derive playing/won from a path against the current level layout. */
export function pathLinkStatusFromPath(
  level: TPathLinkLevel,
  candidate: TGridPos[],
): 'playing' | 'won' {
  if (candidate.length === 0) return 'playing';
  const replay = replayPathOnLevel(level, candidate);
  if (!replay.ok) return 'playing';
  return replay.won ? 'won' : 'playing';
}

/** Demo uses relaxed rules (number order only) so examples stay short and clear. */
function levelForDemoPlayback(level: TPathLinkLevel): TPathLinkLevel {
  if (!level.requireFullBoard) return level;
  return { ...level, requireFullBoard: false };
}

/** Bump when level layouts change so demo-route caches do not go stale. */
const PATH_LINK_DEMO_CACHE_VERSION = 6;
const demoCacheShort = new Map<number, TGridPos[] | null>();
const demoCacheFull = new Map<number, TGridPos[] | null>();

function levelLayoutCacheKey(level: TPathLinkLevel): number {
  let h = (level.levelNumber * 131 + level.rows * 17 + level.cols * 19 + PATH_LINK_DEMO_CACHE_VERSION) >>> 0;
  for (const cp of level.checkpoints) {
    h = (h * 33 + cp.row * 7 + cp.col * 11 + cp.order * 13) >>> 0;
  }
  for (let r = 0; r < level.rows; r += 1) {
    for (let c = 0; c < level.cols; c += 1) {
      if (level.playable[r]?.[c]) h = (h ^ (r * 4099 + c * 257)) >>> 0;
    }
  }
  return h >>> 0;
}

const DFS_NODE_BUDGET = 350_000;

function solvePathLinkLevelDfs(level: TPathLinkLevel, budget = DFS_NODE_BUDGET): TGridPos[] | null {
  const start = level.checkpoints.find((c) => c.order === 1);
  if (!start) return null;
  const startPos = { row: start.row, col: start.col };
  let nodes = 0;

  const search = (path: TGridPos[]): TGridPos[] | null => {
    nodes += 1;
    if (nodes > budget) return null;

    const highest = highestOrderOnPath(level, path);
    if (isPathLinkWin(level, path, highest)) return path;

    const last = path[path.length - 1];
    const seen = new Set(path.map(posKey));
    const candidates = sortExtensionCandidates(
      level,
      path,
      playableNeighbors(level, last).filter((p) => !seen.has(posKey(p))),
    );

    for (const next of candidates) {
      const attempt = tryExtendPath(level, path, next);
      if (!attempt.ok) continue;
      if (attempt.won) return attempt.path;
      const found = search(attempt.path);
      if (found) return found;
    }
    return null;
  };

  return search([startPos]);
}

export type TPathLinkSolveMode = 'demo' | 'fullClear';

/** Demo playback route (checkpoint order; short path). Use fullClear for true full-board solutions. */
export function solvePathLinkLevel(level: TPathLinkLevel, mode: TPathLinkSolveMode = 'demo'): TGridPos[] | null {
  const requireFull = mode === 'fullClear';
  const validateLevel = requireFull ? level : levelForDemoPlayback(level);
  if (level.demoPath?.length && isValidSolutionPath(validateLevel, level.demoPath)) {
    return level.demoPath;
  }

  if (requireFull) {
    const fullKey = levelLayoutCacheKey(level);
    let cachedFull = demoCacheFull.get(fullKey);
    if (cachedFull === undefined) {
      cachedFull = solvePathLinkLevelDfs(level);
      demoCacheFull.set(fullKey, cachedFull);
    }
    if (cachedFull) return cachedFull;
    if (mode === 'fullClear') return null;
  }

  if (level.demoPath?.length && isValidSolutionPath(levelForDemoPlayback(level), level.demoPath)) {
    return level.demoPath;
  }

  const shortKey = levelLayoutCacheKey(level) ^ 0x5bd1e995;
  const cachedShort = demoCacheShort.get(shortKey);
  if (cachedShort !== undefined) return cachedShort;

  const demoLevel = levelForDemoPlayback(level);
  const found = solvePathLinkLevelDfs(demoLevel);
  demoCacheShort.set(shortKey, found);
  return found;
}

export function solvePathLinkLevelFullClear(level: TPathLinkLevel): TGridPos[] | null {
  return solvePathLinkLevel(level, 'fullClear');
}
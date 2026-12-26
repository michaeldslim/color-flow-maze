import { createSeededRng, randomIntWithRng } from './gameLogic';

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

function countPlayableMask(playable: boolean[][]): number {
  return playable.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
}

function firstPlayableCell(playable: boolean[][]): TGridPos | null {
  for (let r = 0; r < playable.length; r += 1) {
    for (let c = 0; c < (playable[r]?.length ?? 0); c += 1) {
      if (playable[r][c]) return { row: r, col: c };
    }
  }
  return null;
}

function isPlayableConnected(playable: boolean[][]): boolean {
  const start = firstPlayableCell(playable);
  if (!start) return false;
  const rows = playable.length;
  const cols = playable[0]?.length ?? 0;
  const target = countPlayableMask(playable);
  const seen = new Set<string>();
  const queue: TGridPos[] = [start];
  seen.add(posKey(start));

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    for (const d of PATH_LINK_DIRS) {
      const nr = current.row + d.row;
      const nc = current.col + d.col;
      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
      if (!playable[nr][nc]) continue;
      const key = `${nr},${nc}`;
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ row: nr, col: nc });
    }
  }
  return seen.size === target;
}

function shufflePositions(cells: TGridPos[], rng: ReturnType<typeof createSeededRng>): TGridPos[] {
  const copy = [...cells];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomIntWithRng(rng, 0, i);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function randomConnectedPlayable(
  rows: number,
  cols: number,
  wallChance: number,
  rng: ReturnType<typeof createSeededRng>,
): boolean[][] | null {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const playable = Array.from({ length: rows }, () => Array.from({ length: cols }, () => true));
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (r === 0 && c === 0) continue;
        if (rng.nextFloat() < wallChance) playable[r][c] = false;
      }
    }
    const total = countPlayableMask(playable);
    if (total < Math.max(14, Math.floor(rows * cols * 0.42))) continue;
    if (!isPlayableConnected(playable)) continue;
    return playable;
  }
  return null;
}

function playableNeighborsFromMask(playable: boolean[][], pos: TGridPos): TGridPos[] {
  const rows = playable.length;
  const cols = playable[0]?.length ?? 0;
  const out: TGridPos[] = [];
  for (const d of PATH_LINK_DIRS) {
    const nr = pos.row + d.row;
    const nc = pos.col + d.col;
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && playable[nr][nc]) {
      out.push({ row: nr, col: nc });
    }
  }
  return out;
}

/** Reject wide-open grids and “just go down column 0” checkpoint rails. */
function playableLayoutIsInteresting(playable: boolean[][]): boolean {
  const rows = playable.length;
  const cols = playable[0]?.length ?? 0;
  const total = rows * cols;
  if (total <= 0) return false;
  const play = countPlayableMask(playable);
  if (play >= total) return false;
  const walls = total - play;
  if (walls < Math.max(5, Math.floor(total * 0.14))) return false;
  if (play > Math.floor(total * 0.82)) return false;
  return true;
}

function hasTrivialColumnCheckpointRail(level: TPathLinkLevel): boolean {
  const cps = [...level.checkpoints].sort((a, b) => a.order - b.order);
  if (cps.length < 3) return false;
  const col = cps[0].col;
  if (!cps.every((c) => c.col === col)) return false;
  for (let i = 1; i < cps.length; i += 1) {
    if (cps[i].row <= cps[i - 1].row) return false;
  }
  let playableInCol = 0;
  for (let r = 0; r < level.rows; r += 1) {
    if (level.playable[r]?.[col]) playableInCol += 1;
  }
  return playableInCol >= level.rows - 1;
}

/** Checkpoints lie on the spine in ascending order (spine is a Hamiltonian path). */
function spineHasAscendingCheckpoints(level: TPathLinkLevel, spine: TGridPos[]): boolean {
  const orders = [...level.checkpoints].sort((a, b) => a.order - b.order);
  let found = 0;
  for (const pos of spine) {
    const cp = orders[found];
    if (cp && pos.row === cp.row && pos.col === cp.col) found += 1;
  }
  return found === orders.length;
}

function levelPassesDifficultyGate(level: TPathLinkLevel, spine: TGridPos[]): boolean {
  if (!playableLayoutIsInteresting(level.playable)) return false;
  if (hasTrivialColumnCheckpointRail(level)) return false;
  if (spine.length !== countPlayableCells(level)) return false;
  if (!spineHasAscendingCheckpoints(level, spine)) return false;
  return true;
}

function buildFallbackWindingLevel(levelNumber: number, seed: number): TPathLinkLevel {
  const size =
    levelNumber === 3 ? 6 : Math.min(7, 5 + Math.floor((levelNumber - 1) / 4));
  const cpCount = Math.min(8, 4 + Math.floor(levelNumber / 2));
  for (let attempt = 0; attempt < 64; attempt += 1) {
    const rng = createSeededRng(seed ^ (attempt * 0x51f15e9));
    const wallChance = 0.26 + (attempt % 12) * 0.02;
    const playable = randomConnectedPlayable(size, size, wallChance, rng);
    if (!playable || !playableLayoutIsInteresting(playable)) continue;
    const start = playable[0]?.[0] ? { row: 0, col: 0 } : firstPlayableCell(playable);
    if (!start) continue;
    const spine = randomHamiltonianPlayable(playable, start, rng, 900_000);
    if (!spine) continue;
    const indices = checkpointIndicesOnPath(spine.length, cpCount);
    if (!indices) continue;
    const checkpoints = indices.map((idx, i) => ({ ...spine[idx], order: i + 1 }));
    const level: TPathLinkLevel = {
      levelNumber,
      rows: size,
      cols: size,
      playable,
      checkpoints,
      requireFullBoard: true,
    };
    if (!levelPassesDifficultyGate(level, spine)) continue;
    return { ...level, demoPath: spine };
  }

  throw new Error(`Path Link: could not build level ${levelNumber} (seed ${seed})`);
}

function randomHamiltonianPlayable(
  playable: boolean[][],
  start: TGridPos,
  rng: ReturnType<typeof createSeededRng>,
  nodeBudget = 500_000,
): TGridPos[] | null {
  const target = countPlayableMask(playable);
  const path: TGridPos[] = [];
  const visited = new Set<string>();
  let nodes = 0;

  const dfs = (pos: TGridPos): boolean => {
    nodes += 1;
    if (nodes > nodeBudget) return false;
    visited.add(posKey(pos));
    path.push(pos);
    if (path.length === target) return true;

    const neighbors = shufflePositions(
      playableNeighborsFromMask(playable, pos).filter((n) => !visited.has(posKey(n))),
      rng,
    );

    for (const next of neighbors) {
      if (dfs(next)) return true;
    }
    visited.delete(posKey(pos));
    path.pop();
    return false;
  };

  return dfs(start) ? path : null;
}

function checkpointIndicesOnPath(pathLength: number, cpCount: number): number[] | null {
  if (pathLength < cpCount) return null;
  if (cpCount === 1) return pathLength >= 1 ? [pathLength - 1] : null;
  const indices: number[] = [0];
  for (let order = 2; order < cpCount; order += 1) {
    const slot = order - 1;
    const maxStart = pathLength - (cpCount - order + 1);
    const idx = Math.min(
      maxStart,
      Math.max(indices[indices.length - 1] + 1, Math.floor((slot / (cpCount - 1)) * (pathLength - 1))),
    );
    indices.push(idx);
  }
  indices.push(pathLength - 1);
  if (indices.length !== cpCount) return null;
  for (let i = 1; i < indices.length; i += 1) {
    if (indices[i] <= indices[i - 1]) return null;
  }
  return indices;
}

function generateMazePathLinkLevel(levelNumber: number, seed: number): TPathLinkLevel | null {
  const size =
    levelNumber === 3 ? 6 : Math.min(7, 5 + Math.floor((levelNumber - 1) / 4));
  const rows = size;
  const cols = size;
  const cpCount = Math.min(8, 4 + Math.floor(levelNumber / 2));
  const wallChance = 0.28 + Math.min(0.12, levelNumber * 0.01);

  for (let attempt = 0; attempt < 28; attempt += 1) {
    const rng = createSeededRng(seed ^ (levelNumber * 0x9e3779b1) ^ (attempt * 0x85ebca6b));
    const playable = randomConnectedPlayable(rows, cols, wallChance, rng);
    if (!playable || !playableLayoutIsInteresting(playable)) continue;

    const start =
      playable[0]?.[0] ? { row: 0, col: 0 } : firstPlayableCell(playable);
    if (!start) continue;

    const base: TPathLinkLevel = {
      levelNumber,
      rows,
      cols,
      playable,
      checkpoints: [{ ...start, order: 1 }],
      requireFullBoard: true,
    };

    const playCount = countPlayableMask(playable);
    const hamiltonBudget = Math.min(280_000, 80_000 + playCount * 4_500);
    const spine = randomHamiltonianPlayable(playable, start, rng, hamiltonBudget);
    if (!spine || spine.length !== countPlayableCells(base)) continue;

    const indices = checkpointIndicesOnPath(spine.length, cpCount);
    if (!indices) continue;

    const checkpoints: TPathLinkCheckpoint[] = indices.map((idx, i) => ({
      ...spine[idx],
      order: i + 1,
    }));

    const level: TPathLinkLevel = { ...base, checkpoints };
    if (!levelPassesDifficultyGate(level, spine)) continue;

    return { ...level, demoPath: spine };
  }
  return null;
}

const generatedLevelCache = new Map<string, TPathLinkLevel>();

export function generatePathLinkLevel(levelNumber: number, seed: number): TPathLinkLevel {
  const cacheKey = `${levelNumber}:${seed}`;
  const cached = generatedLevelCache.get(cacheKey);
  if (cached) return cached;

  let level: TPathLinkLevel | null = null;
  for (let pass = 0; pass < 4 && !level; pass += 1) {
    const s = seed ^ (pass * 0x6c8e9cf5);
    level =
      generateMazePathLinkLevel(levelNumber, s) ??
      generateMazePathLinkLevel(levelNumber, s ^ 0xdeadbeef) ??
      buildFallbackWindingLevel(levelNumber, s);
  }
  if (!level) {
    throw new Error(`Path Link: failed to generate level ${levelNumber}`);
  }
  generatedLevelCache.set(cacheKey, level);
  return level;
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

/** Try several seeds until maze generation succeeds (solvable + difficulty gates). */
export function generatePathLinkLevelForRun(levelNumber: number, runSeed: number): TPathLinkLevel {
  const n = Math.max(1, Math.min(levelNumber, PATH_LINK_LEVEL_COUNT));
  if (n <= 2) return handcraftedPathLinkLevel(n);

  const base = runSeed >>> 0;
  const maxAttempts = n >= 7 ? 10 : 20;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const layoutSeed = (base ^ (attempt * 0x9e3779b9) ^ (n * 0x85ebca6b)) >>> 0;
    try {
      return generatePathLinkLevel(n, layoutSeed);
    } catch {
      // retry with a different layout seed
    }
  }

  const fallback = PATH_LINK_VERIFIED_LAYOUT_SEEDS[n];
  if (fallback !== undefined) return generatePathLinkLevel(n, fallback);
  return generatePathLinkLevel(n, base ^ (n * 0x9e3779b9));
}

/**
 * @param layoutSeed When set (e.g. from a new-game run), level 3+ uses random maze generation.
 *                   Omit for the default verified layouts (tests, first-time tutorial path).
 */
/** Index in `levelSeeds` for the layout used by level `currentLevelNumber + 1`. */
export function runLayoutSeedIndex(currentLevelNumber: number): number {
  return currentLevelNumber;
}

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
  if (layoutSeed !== undefined) {
    return generatePathLinkLevelForRun(n, layoutSeed);
  }
  if (n <= 2) return handcraftedPathLinkLevel(n);
  const verified = PATH_LINK_VERIFIED_LAYOUT_SEEDS[n];
  if (verified !== undefined) return generatePathLinkLevel(n, verified);
  return generatePathLinkLevel(n, 0xc0ffeed ^ (n * 0x9e3779b9));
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
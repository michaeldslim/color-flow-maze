import { createSeededRng, randomIntWithRng } from './gameLogic';

export type TGridPos = { row: number; col: number };
export type TPathLinkCheckpoint = TGridPos & { order: number };
export type TPathLinkLevel = {
  levelNumber: number;
  rows: number;
  cols: number;
  playable: boolean[][];
  checkpoints: TPathLinkCheckpoint[];
  requireFullBoard: boolean;
  demoPath?: TGridPos[];
};

const PATH_LINK_DIRS: TGridPos[] = [
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
];

const posKey = (p: TGridPos) => `${p.row},${p.col}`;

function countPlayableCellsLocal(level: Pick<TPathLinkLevel, 'playable'>): number {
  return level.playable.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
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
  if (spine.length !== countPlayableCellsLocal(level)) return false;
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
    if (!spine || spine.length !== countPlayableCellsLocal(base)) continue;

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

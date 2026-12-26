import {
  countPlayableCells,
  generatePathLinkLevelForRun,
  getPathLinkLevel,
  highestOrderOnPath,
  isPathLinkWin,
  isReplayablePathPrefix,
  maxCheckpointOrder,
  pathLinkStatusFromPath,
  PATH_LINK_LEVEL_COUNT,
  solvePathLinkLevel,
  solvePathLinkLevelFullClear,
  tryExtendPath,
} from '../pathLinkLogic';

describe('pathLinkLogic', () => {
  const level1 = getPathLinkLevel(1);
  const level3 = getPathLinkLevel(3);

  it('requires starting at checkpoint 1', () => {
    expect(tryExtendPath(level1, [], { row: 0, col: 1 }).ok).toBe(false);
    expect(tryExtendPath(level1, [], { row: 0, col: 0 }).ok).toBe(true);
  });

  it('rejects wrong checkpoint order', () => {
    let path = [{ row: 0, col: 0 }];
    const step2Wrong = tryExtendPath(level1, path, { row: 1, col: 0 });
    expect(step2Wrong.ok).toBe(true);
    if (step2Wrong.ok) path = step2Wrong.path;
    const skipTwo = tryExtendPath(level1, path, { row: 0, col: 3 });
    expect(skipTwo.ok).toBe(false);
  });

  it('tutorial levels clear at last number without filling the board', () => {
    const max = maxCheckpointOrder(level1);
    expect(level1.requireFullBoard).toBe(false);
    expect(isPathLinkWin(level1, [{ row: 3, col: 3 }], max)).toBe(true);
  });

  it('challenge levels require the last checkpoint as the final step', () => {
    const full = solvePathLinkLevelFullClear(level3);
    expect(full).not.toBeNull();
    if (!full) return;
    const max = maxCheckpointOrder(level3);
    const lastCp = level3.checkpoints.find((c) => c.order === max);
    expect(lastCp).toBeDefined();
    if (!lastCp) return;
    const end = full[full.length - 1];
    expect(end.row).toBe(lastCp.row);
    expect(end.col).toBe(lastCp.col);
    const idx = full.findIndex((p) => p.row === lastCp.row && p.col === lastCp.col);
    if (idx > 0 && idx < full.length - 1) {
      const attempt = tryExtendPath(level3, full.slice(0, idx), { row: lastCp.row, col: lastCp.col });
      expect(attempt.ok).toBe(false);
    }
  });

  it('challenge levels require every playable cell on the path', () => {
    const max = maxCheckpointOrder(level3);
    expect(level3.requireFullBoard).toBe(true);
    expect(isPathLinkWin(level3, [{ row: 0, col: 0 }], 1)).toBe(false);
    const fakePath = Array.from({ length: countPlayableCells(level3) - 1 }, (_, i) => ({
      row: 0,
      col: i % level3.cols,
    }));
    expect(isPathLinkWin(level3, fakePath, max)).toBe(false);
  });

  it('generates additional levels beyond hand-crafted set', () => {
    const level10 = getPathLinkLevel(10);
    expect(level10.levelNumber).toBe(10);
    expect(level10.requireFullBoard).toBe(true);
    expect(level10.checkpoints.length).toBeGreaterThanOrEqual(4);
  });

  it('level 3 allows extending path along its demo route', () => {
    const level3 = getPathLinkLevel(3);
    const demo = solvePathLinkLevel(level3);
    expect(demo).not.toBeNull();
    if (!demo || demo.length < 3) return;
    let path: { row: number; col: number }[] = [];
    for (const step of demo.slice(0, 3)) {
      const res = tryExtendPath(level3, path, step);
      expect(res.ok).toBe(true);
      if (res.ok) path = res.path;
    }
    const next = demo[3];
    if (next) {
      const after = tryExtendPath(level3, path, next);
      expect(after.ok).toBe(true);
    }
  });

  it('truncates path when dragging back to an earlier cell', () => {
    let path: { row: number; col: number }[] = [];
    for (const step of [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]) {
      const res = tryExtendPath(level1, path, step);
      expect(res.ok).toBe(true);
      if (res.ok) path = res.path;
    }
    const back = tryExtendPath(level1, path, { row: 0, col: 0 });
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.path).toHaveLength(1);
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])(
    'level %i has a demo solution',
    (n) => {
      const level = getPathLinkLevel(n);
      const solution = solvePathLinkLevel(level);
      expect(solution).not.toBeNull();
      if (solution) {
        const demoLevel = level.requireFullBoard ? { ...level, requireFullBoard: false } : level;
        expect(isPathLinkWin(demoLevel, solution, highestOrderOnPath(demoLevel, solution))).toBe(true);
      }
    },
  );

  it('still offers a short demo after full-board solve misses', () => {
    const level3 = getPathLinkLevel(3);
    expect(level3.requireFullBoard).toBe(true);
    const first = solvePathLinkLevel(level3);
    const second = solvePathLinkLevel(level3);
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
  });

  it('level 3 is solvable with full-board rule', () => {
    const level3 = getPathLinkLevel(3);
    const full = solvePathLinkLevelFullClear(level3);
    expect(full).not.toBeNull();
    if (full) {
      expect(full.length).toBe(countPlayableCells(level3));
      expect(isPathLinkWin(level3, full, highestOrderOnPath(level3, full))).toBe(true);
    }
  });

  it('level 3 demo path clears checkpoint order (full clear is separate)', () => {
    const level3 = getPathLinkLevel(3);
    const demo = solvePathLinkLevel(level3);
    const relaxed = { ...level3, requireFullBoard: false };
    expect(demo).not.toBeNull();
    if (demo) {
      expect(isPathLinkWin(relaxed, demo, highestOrderOnPath(relaxed, demo))).toBe(true);
    }
    const full = solvePathLinkLevelFullClear(level3);
    expect(full).not.toBeNull();
    if (full) {
      expect(isPathLinkWin(level3, full, highestOrderOnPath(level3, full))).toBe(true);
    }
  });

  it('challenge levels are mazes, not wide-open grids', () => {
    for (let n = 3; n <= PATH_LINK_LEVEL_COUNT; n += 1) {
      const level = getPathLinkLevel(n);
      if (!level.requireFullBoard) continue;
      const total = level.rows * level.cols;
      expect(countPlayableCells(level)).toBeLessThan(total);
      expect(countPlayableCells(level)).toBeLessThanOrEqual(Math.floor(total * 0.82));
    }
  });

  it.each([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])(
    'level %i is solvable with full-board rule',
    (n) => {
      const level = getPathLinkLevel(n);
      if (!level.requireFullBoard) return;
      const full = solvePathLinkLevelFullClear(level);
      expect(full).not.toBeNull();
      if (full) {
        expect(isPathLinkWin(level, full, highestOrderOnPath(level, full))).toBe(true);
      }
    },
  );

  it('random run seeds produce solvable challenge levels', () => {
    for (let n = 3; n <= 10; n += 1) {
      const level = generatePathLinkLevelForRun(n, 0xdeadc0de ^ (n * 0x1234));
      expect(solvePathLinkLevelFullClear(level)).not.toBeNull();
    }
  });

  it('different run seeds can change the layout', () => {
    const a = generatePathLinkLevelForRun(5, 0xaaaa5555);
    const b = generatePathLinkLevelForRun(5, 0x5555aaaa);
    const key = (l: typeof a) =>
      l.checkpoints.map((c) => `${c.order}:${c.row},${c.col}`).join('|');
    expect(key(a)).not.toBe(key(b));
  });

  it('rejects saved paths that do not match the board layout', () => {
    const levelA = generatePathLinkLevelForRun(6, 0x1111);
    const levelB = generatePathLinkLevelForRun(6, 0x2222);
    const sol = solvePathLinkLevel(levelA);
    expect(sol).not.toBeNull();
    if (!sol) return;
    expect(isReplayablePathPrefix(levelA, sol)).toBe(true);
    expect(isReplayablePathPrefix(levelB, sol)).toBe(false);
    expect(pathLinkStatusFromPath(levelA, sol)).toBe('won');
  });

  it('generated levels use consecutive checkpoint orders', () => {
    for (let n = 9; n <= 16; n += 1) {
      const level = getPathLinkLevel(n);
      const orders = level.checkpoints.map((c) => c.order).sort((a, b) => a - b);
      for (let i = 0; i < orders.length; i += 1) {
        expect(orders[i]).toBe(i + 1);
      }
    }
  });
});
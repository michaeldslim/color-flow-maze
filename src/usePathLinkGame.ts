import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  countPlayableCells,
  getCheckpointOrder,
  getPathLinkLevel,
  PATH_LINK_LEVEL_COUNT,
  solvePathLinkLevel,
  tryExtendPath,
  type TExtendPathResult,
  type TGridPos,
  type TPathLinkLevel,
} from '../pathLinkLogic';
import { shouldShowPathLinkWatchDemo } from './pathLinkDemoSettings';

export type TPathLinkDemoVisibility = {
  watchDemoEnabled: boolean;
  watchDemoSettingLoaded: boolean;
};

const STORAGE_KEY = 'color-flow-maze:path-link:v2';

type TSavedPathLinkV1 = {
  screen?: TPathLinkScreen;
  levelNumber: number;
  path: TGridPos[];
  status: 'playing' | 'won';
};

type TSavedPathLink = TSavedPathLinkV1 & {
  levelSeeds?: number[];
};

export type TPathLinkScreen = 'intro' | 'game';

export type TPathLinkExtendResult =
  | TExtendPathResult
  | { ok: false; reason: 'not_playing' };

function readSavedPathLink(parsed: TSavedPathLink): TSavedPathLink | null {
  if (typeof parsed.levelNumber !== 'number') return null;
  if (!Array.isArray(parsed.path)) return null;
  if (
    parsed.levelSeeds !== undefined &&
    (!Array.isArray(parsed.levelSeeds) ||
      parsed.levelSeeds.some((s) => typeof s !== 'number' || !Number.isInteger(s)))
  ) {
    return null;
  }
  return parsed;
}

async function loadSaved(): Promise<TSavedPathLink | null> {
  try {
    const rawV2 = await AsyncStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed = readSavedPathLink(JSON.parse(rawV2) as TSavedPathLink);
      if (parsed) return parsed;
    }
    const rawV1 = await AsyncStorage.getItem('color-flow-maze:path-link:v1');
    if (!rawV1) return null;
    return readSavedPathLink(JSON.parse(rawV1) as TSavedPathLink);
  } catch {
    return null;
  }
}

function freshRunSeed(): number {
  return Date.now() >>> 0;
}

function seedForLevel(levelSeeds: number[], levelNumber: number): number {
  const direct = levelSeeds[levelNumber - 1];
  if (direct !== undefined) return direct;
  const base = levelSeeds[0] ?? 0xc0ffeed;
  return (base ^ (levelNumber * 0x9e3779b9)) >>> 0;
}

function levelSeedsThrough(baseSeed: number, levelNumber: number): number[] {
  const seeds: number[] = [baseSeed >>> 0];
  for (let i = 1; i < levelNumber; i += 1) {
    seeds[i] = (baseSeed ^ (i * 0x9e3779b9)) >>> 0;
  }
  return seeds;
}

async function saveSaved(data: TSavedPathLink): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // best-effort
  }
}

export function usePathLinkGame(demoVisibility?: TPathLinkDemoVisibility) {
  const [screen, setScreen] = useState<TPathLinkScreen>('intro');
  const [levelNumber, setLevelNumber] = useState(1);
  const [path, setPath] = useState<TGridPos[]>([]);
  const [status, setStatus] = useState<'playing' | 'won'>('playing');
  const [hasResumeProgress, setHasResumeProgress] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [demoActive, setDemoActive] = useState(false);
  const [demoEnded, setDemoEnded] = useState(false);
  const [levelSeeds, setLevelSeeds] = useState<number[]>(() => [freshRunSeed()]);
  const [useRandomLayouts, setUseRandomLayouts] = useState(true);

  const layoutSeed = useRandomLayouts ? seedForLevel(levelSeeds, levelNumber) : undefined;
  const level: TPathLinkLevel = getPathLinkLevel(levelNumber, layoutSeed);
  const demoSolution = solvePathLinkLevel(level);
  const canWatchDemo = demoSolution !== null && demoSolution.length > 0;
  const watchDemoOn =
    demoVisibility?.watchDemoSettingLoaded === true &&
    shouldShowPathLinkWatchDemo(demoVisibility?.watchDemoEnabled === true);
  const showWatchDemo = canWatchDemo && watchDemoOn;
  const demoIsFullClear =
    !!demoSolution &&
    (!level.requireFullBoard || demoSolution.length >= countPlayableCells(level));

  useEffect(() => {
    let cancelled = false;
    void loadSaved().then((saved) => {
      if (cancelled) return;
      if (saved) {
        setLevelNumber(Math.min(saved.levelNumber, PATH_LINK_LEVEL_COUNT));
        setPath(saved.path);
        setStatus(saved.status);
        if (saved.screen === 'game' || saved.screen === 'intro') setScreen(saved.screen);
        setUseRandomLayouts(true);
        if (saved.levelSeeds?.length) {
          setLevelSeeds(saved.levelSeeds);
        } else {
          const base = freshRunSeed();
          setLevelSeeds(levelSeedsThrough(base, Math.max(1, saved.levelNumber)));
        }
        setHasResumeProgress(saved.screen === 'game' || saved.path.length > 0 || saved.levelNumber > 1);
      }
      setIsLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded || demoActive) return;
    void saveSaved({
      screen,
      levelNumber,
      path,
      status,
      levelSeeds,
    });
  }, [isLoaded, demoActive, levelNumber, path, status, screen, levelSeeds]);

  useEffect(() => {
    setDemoActive(false);
  }, [levelNumber]);

  useEffect(() => {
    if (!showWatchDemo && demoActive) {
      setDemoActive(false);
      setDemoEnded(false);
      setPath([]);
      setStatus('playing');
    }
  }, [showWatchDemo, demoActive]);

  useEffect(() => {
    if (!demoActive) return;
    const levelSnapshot = getPathLinkLevel(levelNumber, layoutSeed);
    const sol = solvePathLinkLevel(levelSnapshot);
    if (!sol || sol.length === 0) {
      setDemoActive(false);
      return;
    }

    setPath([]);
    setStatus('playing');
    let step = 0;
    const intervalMs = 400;
    const id = setInterval(() => {
      step += 1;
      if (step > sol.length) return;
      setPath(sol.slice(0, step));
      if (step >= sol.length) {
        clearInterval(id);
        setDemoEnded(true);
        setTimeout(() => {
          setDemoActive(false);
          setDemoEnded(false);
          setPath([]);
          setStatus('playing');
        }, 1800);
      }
    }, intervalMs);

    return () => {
      clearInterval(id);
    };
  }, [demoActive, levelNumber, layoutSeed]);

  const stopDemo = useCallback(() => {
    setDemoActive(false);
    setDemoEnded(false);
    setPath([]);
    setStatus('playing');
  }, []);

  const resetLevel = useCallback(() => {
    setDemoActive(false);
    setPath([]);
    setStatus('playing');
  }, []);

  const startDemo = useCallback(() => {
    if (!showWatchDemo) return false;
    const sol = solvePathLinkLevel(level);
    if (!sol || sol.length === 0) return false;
    setDemoActive(true);
    return true;
  }, [level, showWatchDemo]);

  const extendTo = useCallback(
    (pos: TGridPos): TPathLinkExtendResult => {
      if (demoActive) return { ok: false, reason: 'not_playing' };
      if (status !== 'playing') return { ok: false, reason: 'not_playing' };

      let didWin = false;
      let outcome: TExtendPathResult = { ok: false, reason: 'not_adjacent' };
      setPath((currentPath) => {
        const attempt = tryExtendPath(level, currentPath, pos);
        outcome = attempt;
        if (attempt.ok && attempt.won) didWin = true;
        return attempt.ok ? attempt.path : currentPath;
      });
      if (didWin) setStatus('won');
      return outcome;
    },
    [demoActive, level, status],
  );

  const nextLevel = useCallback(() => {
    if (levelNumber >= PATH_LINK_LEVEL_COUNT) return;
    if (demoActive || demoEnded) return;
    if (status !== 'won') return;
    setDemoActive(false);
    setDemoEnded(false);
    if (useRandomLayouts) {
      setLevelSeeds((prev) => {
        if (prev[levelNumber]) return prev;
        const next = prev.slice();
        next[levelNumber] = (freshRunSeed() ^ (levelNumber * 9973)) >>> 0;
        return next;
      });
    }
    setLevelNumber((n) => n + 1);
    setPath([]);
    setStatus('playing');
  }, [demoActive, demoEnded, levelNumber, status, useRandomLayouts]);

  const continueGame = useCallback(() => {
    setScreen('game');
  }, []);

  const startNewGame = useCallback(() => {
    const seed = freshRunSeed();
    setUseRandomLayouts(true);
    setLevelSeeds([seed]);
    setLevelNumber(1);
    setPath([]);
    setStatus('playing');
    setScreen('game');
    setHasResumeProgress(true);
  }, []);

  const backToIntro = useCallback(() => {
    setDemoActive(false);
    setScreen('intro');
  }, []);

  const demoUpcoming =
    demoActive && demoSolution && path.length < demoSolution.length ? demoSolution[path.length] : null;
  const demoUpcomingOrder =
    demoUpcoming !== null ? getCheckpointOrder(level, demoUpcoming) : null;

  return {
    screen,
    levelNumber,
    level,
    path,
    status,
    maxLevel: PATH_LINK_LEVEL_COUNT,
    hasResumeProgress,
    isLoaded,
    resetLevel,
    extendTo,
    nextLevel,
    continueGame,
    startNewGame,
    backToIntro,
    demoActive,
    canWatchDemo,
    showWatchDemo,
    demoProgress:
      (demoActive || demoEnded) && demoSolution
        ? { current: path.length, total: demoSolution.length }
        : null,
    demoEnded,
    demoIsFullClear,
    demoUpcoming,
    demoUpcomingOrder,
    startDemo,
    stopDemo,
  } as const;
}

export default usePathLinkGame;
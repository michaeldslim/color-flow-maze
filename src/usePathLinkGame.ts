import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { InteractionManager } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  countPlayableCells,
  expandRunLayoutSeeds,
  getCheckpointOrder,
  getPathLinkLevel,
  isReplayablePathPrefix,
  layoutSeedForLevel,
  PATH_LINK_LEVEL_COUNT,
  pathLinkStatusFromPath,
  solvePathLinkLevel,
  tryExtendPath,
  type TExtendPathResult,
  type TGridPos,
} from '../pathLinkLogic';
import { LEVEL_CLEAR_ADVANCE_MS } from './constants';
import { shouldShowPathLinkWatchDemo } from './pathLinkDemoSettings';

export type TPathLinkDemoVisibility = {
  watchDemoEnabled: boolean;
  watchDemoSettingLoaded: boolean;
};

const STORAGE_KEY = 'color-flow-maze:path-link:v2';
const SAVE_DEBOUNCE_MS = 400;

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
  if (parsed.status !== 'playing' && parsed.status !== 'won') return null;
  if (!Number.isFinite(parsed.levelNumber) || parsed.levelNumber < 1) return null;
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

async function saveSaved(data: TSavedPathLink): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // best-effort
  }
}

function isPathLinkRunFullyCleared(levelNumber: number, status: 'playing' | 'won'): boolean {
  return levelNumber >= PATH_LINK_LEVEL_COUNT && status === 'won';
}

function pathLinkCanResume(
  levelNumber: number,
  status: 'playing' | 'won',
  pathLength: number,
  savedScreen: TPathLinkScreen | undefined,
): boolean {
  if (isPathLinkRunFullyCleared(levelNumber, status)) return false;
  return savedScreen === 'game' || pathLength > 0 || levelNumber > 1;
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
  const [levelSeeds, setLevelSeeds] = useState<number[]>(() => expandRunLayoutSeeds(freshRunSeed()));
  const [useRandomLayouts, setUseRandomLayouts] = useState(true);
  const [demoSolution, setDemoSolution] = useState<TGridPos[] | null>(null);
  const [runCompleted, setRunCompleted] = useState(false);
  const levelAdvanceLockRef = useRef(false);
  const demoPlaybackLevelRef = useRef(0);

  const layoutSeed = useRandomLayouts ? layoutSeedForLevel(levelSeeds, levelNumber) : undefined;
  const level = useMemo(
    () => getPathLinkLevel(levelNumber, layoutSeed),
    [levelNumber, layoutSeed, useRandomLayouts],
  );

  const watchDemoOn =
    demoVisibility?.watchDemoSettingLoaded === true &&
    shouldShowPathLinkWatchDemo(demoVisibility?.watchDemoEnabled === true);

  useEffect(() => {
    if (!watchDemoOn && !demoActive && !demoEnded) {
      setDemoSolution(null);
      return;
    }
    if (level.demoPath?.length) {
      setDemoSolution(level.demoPath);
      return;
    }
    if (status === 'playing' && !demoActive) {
      return;
    }
    let cancelled = false;
    const handle = InteractionManager.runAfterInteractions(() => {
      const sol = solvePathLinkLevel(level);
      if (!cancelled) setDemoSolution(sol);
    });
    return () => {
      cancelled = true;
      handle.cancel();
    };
  }, [level, status, watchDemoOn, demoActive, demoEnded]);

  useEffect(() => {
    levelAdvanceLockRef.current = false;
  }, [levelNumber]);

  const demoRoute =
    demoSolution ?? (level.demoPath && level.demoPath.length > 0 ? level.demoPath : null);
  const canWatchDemo = watchDemoOn && demoRoute !== null && demoRoute.length > 0;
  const showWatchDemo = canWatchDemo && watchDemoOn;
  const demoIsFullClear =
    !!demoRoute &&
    (!level.requireFullBoard || demoRoute.length >= countPlayableCells(level));

  useEffect(() => {
    let cancelled = false;
    void loadSaved().then((saved) => {
      if (cancelled) return;
      if (saved) {
        const levelNumberLoaded = Math.min(
          Math.max(1, saved.levelNumber),
          PATH_LINK_LEVEL_COUNT,
        );
        const base = saved.levelSeeds?.[0] ?? freshRunSeed();
        const seeds = expandRunLayoutSeeds(base, saved.levelSeeds);
        const layout = layoutSeedForLevel(seeds, levelNumberLoaded);
        const loadedLevel = getPathLinkLevel(levelNumberLoaded, layout);

        let pathLoaded = saved.path;
        let statusLoaded = saved.status;

        if (pathLoaded.length > 0 && !isReplayablePathPrefix(loadedLevel, pathLoaded)) {
          pathLoaded = [];
          statusLoaded = 'playing';
        } else if (pathLoaded.length > 0) {
          statusLoaded = pathLinkStatusFromPath(loadedLevel, pathLoaded);
        } else if (statusLoaded !== 'won') {
          statusLoaded = 'playing';
        }

        setLevelNumber(levelNumberLoaded);
        setPath(pathLoaded);
        setStatus(statusLoaded);
        // Cold start always opens intro; progress above powers “Continue”.
        setScreen('intro');
        setUseRandomLayouts(true);
        setLevelSeeds(seeds);
        setHasResumeProgress(
          pathLinkCanResume(
            levelNumberLoaded,
            statusLoaded,
            pathLoaded.length,
            saved.screen,
          ),
        );
      }
      setIsLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded || demoActive) return;
    const id = setTimeout(() => {
      void saveSaved({
        screen,
        levelNumber,
        path,
        status,
        levelSeeds,
      });
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(id);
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
    if (!demoActive) {
      demoPlaybackLevelRef.current = 0;
      return;
    }
    if (demoPlaybackLevelRef.current === levelNumber) return;

    const runPlayback = (sol: TGridPos[]) => {
      demoPlaybackLevelRef.current = levelNumber;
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
      return () => clearInterval(id);
    };

    const sol = demoRoute;
    if (sol && sol.length > 0) {
      return runPlayback(sol);
    }

    let cancelled = false;
    let clearIntervalOnSol: (() => void) | undefined;
    const handle = InteractionManager.runAfterInteractions(() => {
      const computed = solvePathLinkLevel(level);
      if (cancelled) return;
      if (!computed || computed.length === 0) {
        setDemoActive(false);
        return;
      }
      setDemoSolution(computed);
      if (demoPlaybackLevelRef.current === levelNumber) return;
      clearIntervalOnSol = runPlayback(computed);
    });

    return () => {
      cancelled = true;
      handle.cancel();
      clearIntervalOnSol?.();
    };
  }, [demoActive, demoRoute, level, levelNumber]);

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
    setDemoActive(true);
    return true;
  }, [showWatchDemo]);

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
      if (didWin) {
        setStatus('won');
        if (levelNumber >= PATH_LINK_LEVEL_COUNT) {
          setRunCompleted(true);
          setHasResumeProgress(false);
        }
      }
      return outcome;
    },
    [demoActive, level, levelNumber, status],
  );

  const nextLevel = useCallback(() => {
    if (levelAdvanceLockRef.current) return;
    if (levelNumber >= PATH_LINK_LEVEL_COUNT) return;
    if (demoActive || demoEnded) return;
    if (status !== 'won') return;
    levelAdvanceLockRef.current = true;
    setDemoActive(false);
    setDemoEnded(false);
    setLevelNumber((n) => n + 1);
    setPath([]);
    setStatus('playing');
  }, [demoActive, demoEnded, levelNumber, status]);

  useEffect(() => {
    if (screen !== 'game') return;
    if (status !== 'won') return;
    if (demoActive || demoEnded) return;
    if (levelNumber >= PATH_LINK_LEVEL_COUNT) return;

    const id = setTimeout(() => {
      nextLevel();
    }, LEVEL_CLEAR_ADVANCE_MS);
    return () => clearTimeout(id);
  }, [screen, status, demoActive, demoEnded, levelNumber, nextLevel]);

  const continueGame = useCallback(() => {
    setScreen('game');
  }, []);

  const startNewGame = useCallback(() => {
    const seeds = expandRunLayoutSeeds(freshRunSeed());
    setUseRandomLayouts(true);
    setLevelSeeds(seeds);
    setLevelNumber(1);
    setPath([]);
    setStatus('playing');
    setRunCompleted(false);
    setScreen('game');
    setHasResumeProgress(true);
  }, []);

  const dismissRunCompleted = useCallback(() => {
    setRunCompleted(false);
  }, []);

  const completeRunCelebration = useCallback(() => {
    setRunCompleted(false);
    setDemoActive(false);
    setHasResumeProgress(false);
    setScreen('intro');
  }, []);

  const backToIntro = useCallback(() => {
    setDemoActive(false);
    setRunCompleted(false);
    setScreen('intro');
    if (isPathLinkRunFullyCleared(levelNumber, status)) {
      setHasResumeProgress(false);
    }
  }, [levelNumber, status]);

  const demoUpcoming =
    demoActive && demoRoute && path.length < demoRoute.length ? demoRoute[path.length] : null;
  const demoUpcomingOrder =
    demoUpcoming !== null ? getCheckpointOrder(level, demoUpcoming) : null;

  return {
    screen,
    levelNumber,
    level,
    path,
    status,
    runCompleted,
    maxLevel: PATH_LINK_LEVEL_COUNT,
    hasResumeProgress,
    isLoaded,
    isLevelResolving: false,
    resetLevel,
    extendTo,
    nextLevel,
    continueGame,
    startNewGame,
    dismissRunCompleted,
    completeRunCelebration,
    backToIntro,
    demoActive,
    canWatchDemo,
    showWatchDemo,
    demoProgress:
      (demoActive || demoEnded) && demoRoute
        ? { current: path.length, total: demoRoute.length }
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
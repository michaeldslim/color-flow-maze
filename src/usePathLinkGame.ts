import { useCallback, useEffect, useRef, useState } from 'react';
import { InteractionManager } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  countPlayableCells,
  expandRunLayoutSeeds,
  getCheckpointOrder,
  getPathLinkLevel,
  isReplayablePathPrefix,
  PATH_LINK_LEVEL_COUNT,
  pathLinkStatusFromPath,
  solvePathLinkLevel,
  tryExtendPath,
  type TExtendPathResult,
  type TGridPos,
  type TPathLinkLevel,
} from '../pathLinkLogic';
import {
  bakePathLinkLevels,
  buildPathLinkLevel,
  initialPathLinkRunCache,
  type TPathLinkRunCache,
} from './pathLinkRunBakery';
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
  const [runCache, setRunCache] = useState<TPathLinkRunCache>(() =>
    initialPathLinkRunCache(expandRunLayoutSeeds(0xc0ffeed), true),
  );

  const levelAdvanceLockRef = useRef(false);
  const demoPlaybackLevelRef = useRef(0);
  const bakeGenerationRef = useRef(0);
  const runCacheRef = useRef(runCache);
  const levelDisplayRef = useRef<TPathLinkLevel>(getPathLinkLevel(1));

  runCacheRef.current = runCache;

  const cachedLevel = runCache.get(levelNumber);
  if (cachedLevel) {
    levelDisplayRef.current = cachedLevel;
  }
  const level = cachedLevel ?? levelDisplayRef.current;
  const isLevelResolving = useRandomLayouts && levelNumber > 2 && !cachedLevel;

  const throughLevel = Math.min(PATH_LINK_LEVEL_COUNT, levelNumber + 1);

  useEffect(() => {
    if (!isLoaded) return;
    const generation = (bakeGenerationRef.current += 1);
    let cancelled = false;

    void (async () => {
      while (!cancelled && bakeGenerationRef.current === generation) {
        const working = new Map(runCacheRef.current);
        const more = await bakePathLinkLevels(
          working,
          levelSeeds,
          useRandomLayouts,
          levelNumber,
          throughLevel,
          1,
          () => cancelled || bakeGenerationRef.current !== generation,
        );
        if (cancelled || bakeGenerationRef.current !== generation) return;
        runCacheRef.current = working;
        setRunCache(new Map(working));
        if (!more) break;
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 100);
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, levelSeeds, useRandomLayouts, levelNumber, throughLevel]);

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
    let cancelled = false;
    const handle = InteractionManager.runAfterInteractions(() => {
      const sol = solvePathLinkLevel(level);
      if (!cancelled) setDemoSolution(sol);
    });
    return () => {
      cancelled = true;
      handle.cancel();
    };
  }, [level, watchDemoOn, demoActive, demoEnded]);

  useEffect(() => {
    levelAdvanceLockRef.current = false;
  }, [levelNumber]);

  const canWatchDemo =
    watchDemoOn && demoSolution !== null && demoSolution.length > 0;
  const showWatchDemo = canWatchDemo && watchDemoOn;
  const demoIsFullClear =
    !!demoSolution &&
    (!level.requireFullBoard || demoSolution.length >= countPlayableCells(level));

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

        const loadedLevel = buildPathLinkLevel(levelNumberLoaded, seeds, true);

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

        const cache = initialPathLinkRunCache(seeds, true);
        cache.set(levelNumberLoaded, loadedLevel);

        setLevelNumber(levelNumberLoaded);
        setPath(pathLoaded);
        setStatus(statusLoaded);
        if (saved.screen === 'game' || saved.screen === 'intro') setScreen(saved.screen);
        setUseRandomLayouts(true);
        setLevelSeeds(seeds);
        setRunCache(cache);
        levelDisplayRef.current = loadedLevel;
        setHasResumeProgress(
          saved.screen === 'game' || pathLoaded.length > 0 || levelNumberLoaded > 1,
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

    const sol = demoSolution ?? level.demoPath;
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
  }, [demoActive, level, levelNumber, demoSolution]);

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
      if (isLevelResolving) return { ok: false, reason: 'not_playing' };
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
    [demoActive, isLevelResolving, level, status],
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
    const seed = freshRunSeed();
    const seeds = expandRunLayoutSeeds(seed);
    const cache = initialPathLinkRunCache(seeds, true);
    levelDisplayRef.current = cache.get(1) ?? buildPathLinkLevel(1, seeds, true);
    setUseRandomLayouts(true);
    setLevelSeeds(seeds);
    setRunCache(cache);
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
    isLevelResolving,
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
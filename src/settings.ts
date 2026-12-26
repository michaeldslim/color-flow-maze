import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import {
  PATH_LINK_DEMO_LIMIT_ENABLED_KEY,
  PATH_LINK_WATCH_DEMO_ENABLED_KEY,
} from './pathLinkDemoSettings';

export const SOUND_ENABLED_KEY = 'color-flow-maze:sound-enabled';
export const MOVE_LIMIT_ENABLED_KEY = 'color-flow-maze:move-limit-enabled';
export const GAME_MODE_KEY = 'color-flow-maze:game-mode';

export type TGameMode = 'maze' | 'pathLink';

async function loadBoolSetting(key: string, defaultValue: boolean): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw === null) return defaultValue;
    return raw === 'true';
  } catch {
    return defaultValue;
  }
}

async function saveBoolSetting(key: string, enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(key, enabled ? 'true' : 'false');
  } catch {
    // best-effort
  }
}

export async function loadSoundEnabled(): Promise<boolean> {
  return loadBoolSetting(SOUND_ENABLED_KEY, true);
}

export async function saveSoundEnabled(enabled: boolean): Promise<void> {
  await saveBoolSetting(SOUND_ENABLED_KEY, enabled);
}

export async function loadMoveLimitEnabled(): Promise<boolean> {
  return loadBoolSetting(MOVE_LIMIT_ENABLED_KEY, false);
}

export async function saveMoveLimitEnabled(enabled: boolean): Promise<void> {
  await saveBoolSetting(MOVE_LIMIT_ENABLED_KEY, enabled);
}

export async function loadGameMode(): Promise<TGameMode> {
  try {
    const raw = await AsyncStorage.getItem(GAME_MODE_KEY);
    if (raw === 'pathLink' || raw === 'maze') return raw;
    return 'maze';
  } catch {
    return 'maze';
  }
}

export async function saveGameMode(mode: TGameMode): Promise<void> {
  try {
    await AsyncStorage.setItem(GAME_MODE_KEY, mode);
  } catch {
    // best-effort
  }
}

export async function loadPathLinkWatchDemoEnabled(): Promise<boolean> {
  try {
    const rawNew = await AsyncStorage.getItem(PATH_LINK_WATCH_DEMO_ENABLED_KEY);
    if (rawNew !== null) return rawNew === 'true';
    const rawOld = await AsyncStorage.getItem(PATH_LINK_DEMO_LIMIT_ENABLED_KEY);
    if (rawOld !== null) return rawOld !== 'true';
  } catch {
    // ignore
  }
  return true;
}

export async function savePathLinkWatchDemoEnabled(enabled: boolean): Promise<void> {
  await saveBoolSetting(PATH_LINK_WATCH_DEMO_ENABLED_KEY, enabled);
}

function useBoolSetting(
  key: 'sound' | 'moveLimit' | 'pathLinkWatchDemo',
  load: () => Promise<boolean>,
  save: (enabled: boolean) => Promise<void>,
  initial: boolean,
) {
  const [enabled, setEnabled] = useState(initial);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void load().then((value) => {
      if (!cancelled) {
        setEnabled(value);
        setIsLoaded(true);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per setting key
  }, [key]);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      void save(next);
      return next;
    });
  }, [save]);

  return { enabled, toggle, isLoaded };
}

export function useSoundEnabled() {
  const { enabled, toggle, isLoaded } = useBoolSetting('sound', loadSoundEnabled, saveSoundEnabled, true);
  return { soundEnabled: enabled, toggleSound: toggle, isLoaded };
}

export function useMoveLimitEnabled() {
  const { enabled, toggle, isLoaded } = useBoolSetting('moveLimit', loadMoveLimitEnabled, saveMoveLimitEnabled, false);
  return { moveLimitEnabled: enabled, toggleMoveLimit: toggle, isLoaded };
}

export function usePathLinkWatchDemoEnabled() {
  const { enabled, toggle, isLoaded } = useBoolSetting(
    'pathLinkWatchDemo',
    loadPathLinkWatchDemoEnabled,
    savePathLinkWatchDemoEnabled,
    true,
  );
  return { pathLinkWatchDemoEnabled: enabled, togglePathLinkWatchDemo: toggle, isLoaded };
}

export function useGameMode() {
  const [gameMode, setGameMode] = useState<TGameMode>('maze');
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void loadGameMode().then((mode) => {
      if (!cancelled) {
        setGameMode(mode);
        setIsLoaded(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setMode = useCallback((mode: TGameMode) => {
    setGameMode(mode);
    void saveGameMode(mode);
  }, []);

  return { gameMode, setGameMode: setMode, isLoaded };
}

// Centralized configuration constants used across the app
import appJson from '../app.json';

export const APP_VERSION = appJson.expo.version;
export const TUTORIAL_MAX_LEVEL = 10;
export const CHALLENGE_MAX_LEVEL = 50;
export const MAX_ROUND = 5;
/** @deprecated Use getMaxLevel(round) from difficulty.ts */
export const MAX_LEVEL = CHALLENGE_MAX_LEVEL;
export const UNDO_LIMIT = 5;
export const LEVEL_TIME_SECONDS = 60;
export const TIMER_ENABLED = true;
/** Delay after stage clear before auto-advancing to the next level (maze + path link). */
export const LEVEL_CLEAR_ADVANCE_MS = 1500;
/** Celebration fireworks duration before Path Link returns to intro. */
export const FIREWORKS_DURATION_MS = 4500;

// Export other app-level constants here as needed in future

export default {
  APP_VERSION,
  TUTORIAL_MAX_LEVEL,
  CHALLENGE_MAX_LEVEL,
  MAX_ROUND,
  MAX_LEVEL,
  UNDO_LIMIT,
  LEVEL_TIME_SECONDS,
  TIMER_ENABLED,
  LEVEL_CLEAR_ADVANCE_MS,
};

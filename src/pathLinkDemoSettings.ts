/** @deprecated migrated to PATH_LINK_WATCH_DEMO_ENABLED_KEY */
export const PATH_LINK_DEMO_LIMIT_ENABLED_KEY = 'color-flow-maze:path-link-demo-limit-enabled';
export const PATH_LINK_WATCH_DEMO_ENABLED_KEY = 'color-flow-maze:path-link-watch-demo-enabled';

/** Setting ON → may show the walkthrough button (still requires a solvable demo). */
export function shouldShowPathLinkWatchDemo(watchDemoEnabled: boolean): boolean {
  return watchDemoEnabled;
}
import { shouldShowPathLinkWatchDemo } from '../src/pathLinkDemoSettings';

describe('pathLinkDemoSettings', () => {
  it('shows walkthrough button only when setting is ON', () => {
    expect(shouldShowPathLinkWatchDemo(true)).toBe(true);
    expect(shouldShowPathLinkWatchDemo(false)).toBe(false);
  });
});
import {
  expandRunLayoutSeeds,
  getPathLinkLevel,
  layoutSeedForLevel,
  PATH_LINK_LEVEL_COUNT,
} from '../pathLinkLogic';
import { pathLinkVariantIndex } from '../pathLinkLevelBank';

describe('pathLink JSON bank', () => {
  it('loads every challenge stage instantly from the bank', () => {
    const seeds = expandRunLayoutSeeds(0xc0ffee);
    const start = Date.now();
    for (let n = 3; n <= PATH_LINK_LEVEL_COUNT; n += 1) {
      const layout = layoutSeedForLevel(seeds, n);
      const level = getPathLinkLevel(n, layout);
      expect(level.levelNumber).toBe(n);
      expect(level.checkpoints.length).toBeGreaterThan(0);
    }
    expect(Date.now() - start).toBeLessThan(200);
  });

  it('picks deterministic variants from layout seeds', () => {
    const a = pathLinkVariantIndex(8, 0xaaaa, 10);
    const b = pathLinkVariantIndex(8, 0xaaaa, 10);
    const c = pathLinkVariantIndex(8, 0xbbbb, 10);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});
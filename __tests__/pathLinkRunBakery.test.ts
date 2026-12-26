import { expandRunLayoutSeeds, PATH_LINK_LEVEL_COUNT } from '../pathLinkLogic';
import {
  bakePathLinkRunInto,
  initialPathLinkRunCache,
  pathLinkBakeOrder,
} from '../src/pathLinkRunBakery';

describe('pathLinkRunBakery', () => {
  it('expandRunLayoutSeeds is stable for the same base', () => {
    const a = expandRunLayoutSeeds(0xabc);
    const b = expandRunLayoutSeeds(0xabc);
    expect(a).toEqual(b);
    expect(a).toHaveLength(PATH_LINK_LEVEL_COUNT);
  });

  it('prioritizes the current level in bake order', () => {
    expect(pathLinkBakeOrder(8)[0]).toBe(8);
    expect(pathLinkBakeOrder(8)).toContain(9);
    expect(pathLinkBakeOrder(8)).toContain(7);
  });

  it('bakes ahead of the current stage first', async () => {
    const seeds = expandRunLayoutSeeds(0x12345);
    const cache = initialPathLinkRunCache(seeds, true);
    await bakePathLinkRunInto(cache, seeds, true, 8, () => cache.size >= 6);
    expect(cache.has(8)).toBe(true);
    expect(cache.has(9)).toBe(true);
  }, 30_000);
});
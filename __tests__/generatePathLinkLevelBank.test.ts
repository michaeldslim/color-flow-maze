import { writeFileSync, mkdirSync } from 'fs';
import path from 'path';
import { PATH_LINK_LEVEL_COUNT, type TPathLinkLevel } from '../pathLinkLogic';
import { generatePathLinkLevel } from '../pathLinkGeneration';
import {
  PATH_LINK_BANK_VERSION,
  PATH_LINK_VARIANTS_PER_LEVEL,
} from '../pathLinkLevelBank';

type TPathLinkLevelSpec = Omit<TPathLinkLevel, 'levelNumber'>;
type TPathLinkLevelBank = {
  version: number;
  variantsPerLevel: number;
  levels: Record<string, TPathLinkLevelSpec[]>;
};

const VERIFIED_SEEDS: Record<number, number> = {
  3: 0x1e3a103,
  4: 0x1e3a104,
  5: 0x7a9e120,
  6: 0x7a9e120,
  7: 0x1e3a107,
  8: 0x5da6cdc8,
  9: 0xa6058dea,
  10: 0x07dc0b51,
  11: 0x607f3af3,
  12: 0x5b1e40bb,
  13: 0xa4cc2e65,
  14: 0x8efe6275,
  15: 0x402fa93a,
  16: 0xdea9c4d1,
};

function toSpec(level: TPathLinkLevel): TPathLinkLevelSpec {
  return {
    rows: level.rows,
    cols: level.cols,
    playable: level.playable,
    checkpoints: level.checkpoints,
    requireFullBoard: level.requireFullBoard,
    demoPath: level.demoPath,
  };
}

function layoutKey(level: TPathLinkLevel): string {
  const cps = level.checkpoints.map((c) => `${c.order}:${c.row},${c.col}`).join('|');
  const mask = level.playable.map((row) => row.map((c) => (c ? '1' : '0')).join('')).join('/');
  return `${cps}#${mask}`;
}

describe('generatePathLinkLevelBank', () => {
  it('writes assets/pathLink/levelBank.json when GENERATE_PATH_LINK_BANK=1', () => {
    if (process.env.GENERATE_PATH_LINK_BANK !== '1') return;

    const levels: TPathLinkLevelBank['levels'] = {};

    for (let n = 3; n <= PATH_LINK_LEVEL_COUNT; n += 1) {
      const variants: TPathLinkLevelSpec[] = [];
      const seen = new Set<string>();

      const verifiedSeed = VERIFIED_SEEDS[n];
      if (verifiedSeed !== undefined) {
        const verified = generatePathLinkLevel(n, verifiedSeed);
        variants.push(toSpec(verified));
        seen.add(layoutKey(verified));
      }

      let attempt = 0;
      while (variants.length < PATH_LINK_VARIANTS_PER_LEVEL && attempt < 400) {
        const seed = (n * 0x0100001 + attempt * 0x9e3779b9 + 0x1234abcd) >>> 0;
        attempt += 1;
        try {
          const level = generatePathLinkLevel(n, seed);
          const key = layoutKey(level);
          if (seen.has(key)) continue;
          seen.add(key);
          variants.push(toSpec(level));
        } catch {
          // try another seed
        }
      }

      if (variants.length < PATH_LINK_VARIANTS_PER_LEVEL) {
        throw new Error(`Level ${n}: only collected ${variants.length} variants`);
      }

      levels[String(n)] = variants;
    }

    const payload: TPathLinkLevelBank = {
      version: PATH_LINK_BANK_VERSION,
      variantsPerLevel: PATH_LINK_VARIANTS_PER_LEVEL,
      levels,
    };

    const outDir = path.join(__dirname, '..', 'assets', 'pathLink');
    mkdirSync(outDir, { recursive: true });
    const outFile = path.join(outDir, 'levelBank.json');
    writeFileSync(outFile, `${JSON.stringify(payload)}\n`, 'utf8');
    expect(payload.version).toBe(PATH_LINK_BANK_VERSION);
  }, 300_000);
});
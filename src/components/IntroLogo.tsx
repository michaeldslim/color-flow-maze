import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, introStyles } from '../theme';
import type { TGameMode } from '../settings';

const CELL = 15;
const GAP = 3;

type TMazeCellKind = 'empty' | 'wall' | 'start' | 'trail' | 'goal' | 'accent';

const MAZE_PALETTE: Record<TMazeCellKind, { bg: string; border?: string }> = {
  empty: { bg: colors.cellEmpty, border: colors.cellEmptyBorder },
  wall: { bg: colors.cellWall },
  start: { bg: colors.cellStart },
  trail: { bg: colors.cellTrail },
  goal: { bg: colors.cellGoal },
  accent: { bg: colors.accent },
};

const MAZE_GRID: TMazeCellKind[][] = [
  ['wall', 'empty', 'start', 'trail', 'goal'],
  ['wall', 'empty', 'trail', 'trail', 'empty'],
  ['empty', 'trail', 'trail', 'accent', 'empty'],
  ['trail', 'trail', 'empty', 'empty', 'wall'],
  ['goal', 'trail', 'start', 'trail', 'wall'],
];

type TPathLinkCell =
  | { kind: 'wall' }
  | { kind: 'walk' }
  | { kind: 'todo' }
  | { kind: 'path' }
  | { kind: 'checkpoint'; order: number };

/** Mini Path Link board: walls, green todos, blue path, numbered checkpoints. */
const PATH_LINK_GRID: TPathLinkCell[][] = [
  [{ kind: 'wall' }, { kind: 'walk' }, { kind: 'checkpoint', order: 1 }, { kind: 'path' }, { kind: 'path' }],
  [{ kind: 'wall' }, { kind: 'todo' }, { kind: 'path' }, { kind: 'path' }, { kind: 'walk' }],
  [{ kind: 'walk' }, { kind: 'path' }, { kind: 'path' }, { kind: 'checkpoint', order: 3 }, { kind: 'todo' }],
  [{ kind: 'walk' }, { kind: 'path' }, { kind: 'checkpoint', order: 2 }, { kind: 'path' }, { kind: 'wall' }],
  [{ kind: 'wall' }, { kind: 'wall' }, { kind: 'path' }, { kind: 'walk' }, { kind: 'wall' }],
];

function mazeCellStyle(kind: TMazeCellKind) {
  const palette = MAZE_PALETTE[kind];
  return {
    backgroundColor: palette.bg,
    borderWidth: palette.border ? 1 : 0,
    borderColor: palette.border,
  };
}

function pathLinkCellStyle(cell: TPathLinkCell) {
  switch (cell.kind) {
    case 'wall':
      return {
        backgroundColor: colors.cellWall,
        borderWidth: 0,
        borderColor: colors.cellEmptyBorder,
      };
    case 'walk':
      return {
        backgroundColor: '#152238',
        borderWidth: 1,
        borderColor: '#3B82F6',
      };
    case 'todo':
      return {
        backgroundColor: '#14291f',
        borderWidth: 2,
        borderColor: '#4ADE80',
      };
    case 'path':
      return {
        backgroundColor: '#1D4ED8',
        borderWidth: 1,
        borderColor: colors.accentText,
      };
    case 'checkpoint':
      return {
        backgroundColor: '#16A34A',
        borderWidth: 2,
        borderColor: colors.accentText,
      };
    default:
      return { backgroundColor: colors.cellEmpty, borderWidth: 0, borderColor: colors.cellEmptyBorder };
  }
}

type Props = {
  gameMode: TGameMode;
};

export default function IntroLogo({ gameMode }: Props) {
  const { t } = useTranslation();

  const a11yLabel = useMemo(
    () =>
      gameMode === 'pathLink'
        ? `${t('app.title')} — ${t('settings.gameModePathLink')}`
        : `${t('app.title')} — ${t('settings.gameModeMaze')}`,
    [gameMode, t],
  );

  return (
    <View style={introStyles.introLogoOuter} accessibilityRole="image" accessibilityLabel={a11yLabel}>
      {gameMode === 'pathLink' ? (
        <View>
          {PATH_LINK_GRID.map((row, rowIndex) => (
            <View key={rowIndex} style={introStyles.introLogoRow}>
              {row.map((cell, colIndex) => {
                const cellStyle = pathLinkCellStyle(cell);
                const isCheckpoint = cell.kind === 'checkpoint';
                return (
                  <View
                    key={`${rowIndex}-${colIndex}`}
                    style={[
                      introStyles.introLogoCell,
                      {
                        width: CELL,
                        height: CELL,
                        marginRight: colIndex < row.length - 1 ? GAP : 0,
                        alignItems: 'center',
                        justifyContent: 'center',
                        ...cellStyle,
                      },
                    ]}
                  >
                    {isCheckpoint ? (
                      <Text style={introStyles.introLogoCheckpointText}>{cell.order}</Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      ) : (
        <View>
          {MAZE_GRID.map((row, rowIndex) => (
            <View key={rowIndex} style={introStyles.introLogoRow}>
              {row.map((kind, colIndex) => (
                <View
                  key={`${rowIndex}-${colIndex}`}
                  style={[
                    introStyles.introLogoCell,
                    {
                      width: CELL,
                      height: CELL,
                      marginRight: colIndex < row.length - 1 ? GAP : 0,
                      ...mazeCellStyle(kind),
                    },
                  ]}
                />
              ))}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
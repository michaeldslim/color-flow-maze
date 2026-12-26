import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import PathLinkBoard from '../components/PathLinkBoard';
import { colors, gameStyles } from '../theme';
import {
  countPlayableCells,
  highestOrderOnPath,
  maxCheckpointOrder,
  type TGridPos,
  type TPathLinkLevel,
} from '../../pathLinkLogic';
type Props = {
  appliedTopPadding: number;
  bottomInset: number;
  boardSize: number;
  level: TPathLinkLevel;
  levelNumber: number;
  maxLevel: number;
  path: TGridPos[];
  status: 'playing' | 'won';
  demoActive: boolean;
  showWatchDemo: boolean;
  demoProgress: { current: number; total: number } | null;
  demoUpcoming: TGridPos | null;
  demoUpcomingOrder: number | null;
  demoEnded: boolean;
  demoIsFullClear: boolean;
  onBackToIntro: () => void;
  onReset: () => void;
  onNextLevel: () => void;
  onExtend: (pos: TGridPos) => void;
  onStartDemo: () => void;
  onStopDemo: () => void;
};

export default function PathLinkGame({
  appliedTopPadding,
  bottomInset,
  boardSize,
  level,
  levelNumber,
  maxLevel,
  path,
  status,
  demoActive,
  showWatchDemo,
  demoProgress,
  demoUpcoming,
  demoUpcomingOrder,
  demoEnded,
  demoIsFullClear,
  onBackToIntro,
  onReset,
  onNextLevel,
  onExtend,
  onStartDemo,
  onStopDemo,
}: Props) {
  const { t } = useTranslation();
  const won = status === 'won' && !demoActive && !demoEnded;
  const nextDisabled = !won || levelNumber >= maxLevel || demoActive || demoEnded;

  const subtitle = useMemo(() => {
    if (demoEnded) {
      return demoIsFullClear ? t('pathLink.demoCompleteFull') : t('pathLink.demoCompletePartial');
    }
    if (demoActive && demoProgress) {
      if (demoUpcomingOrder !== null) {
        return t('pathLink.demoNextCheckpoint', {
          step: demoProgress.current + 1,
          total: demoProgress.total,
          order: demoUpcomingOrder,
        });
      }
      return t('pathLink.demoPlaying', {
        step: demoProgress.current + 1,
        total: demoProgress.total,
      });
    }
    if (won) return t('pathLink.stageClear');
    const total = countPlayableCells(level);
    const maxOrder = maxCheckpointOrder(level);
    const highest = highestOrderOnPath(level, path);
    if (level.requireFullBoard && path.length < total && highest >= maxOrder - 1) {
      return t('pathLink.fillRemaining', { remaining: total - path.length });
    }
    if (level.requireFullBoard) return t('pathLink.subtitleFullBoard');
    return t('pathLink.subtitlePlaying');
  }, [won, level, path, t, demoActive, demoEnded, demoIsFullClear, demoProgress, demoUpcomingOrder]);

  const playableTotal = countPlayableCells(level);
  const showFillUi = level.requireFullBoard && !demoActive;
  const fillRatio = playableTotal > 0 ? path.length / playableTotal : 0;

  return (
    <SafeAreaView style={[gameStyles.safeArea, { paddingTop: appliedTopPadding, paddingBottom: bottomInset }]}>
      <View style={gameStyles.container}>
        <View style={gameStyles.hudContainer}>
          <View style={gameStyles.hudHeaderRow}>
            <View style={gameStyles.hudHeaderSide} />
            <View style={gameStyles.hudHeaderCenter}>
              <Text style={gameStyles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                {t('pathLink.title')}
              </Text>
            </View>
            <View style={gameStyles.hudHeaderSide}>
              <Pressable
                onPress={onBackToIntro}
                accessibilityRole="button"
                accessibilityLabel={t('game.mainMenu')}
                hitSlop={8}
              >
                <Text style={gameStyles.pathLinkMenuLink}>{t('game.mainMenu')}</Text>
              </Pressable>
            </View>
          </View>
          <Text
            style={[
              gameStyles.subtitle,
              won && gameStyles.pathLinkSubtitleWin,
              (demoActive || demoEnded) && gameStyles.pathLinkSubtitleDemo,
            ]}
          >
            {subtitle}
          </Text>
          {demoActive ? (
            <Text style={gameStyles.hudText}>{t('pathLink.demoHintRelax')}</Text>
          ) : null}
          {showFillUi && !won ? (
            <>
              <Text style={gameStyles.pathLinkTileProgress}>
                {t('pathLink.tileProgress', { current: path.length, total: playableTotal })}
              </Text>
              <View style={gameStyles.pathLinkFillProgressTrack}>
                <View
                  style={[gameStyles.pathLinkFillProgressFill, { width: `${Math.min(100, fillRatio * 100)}%` }]}
                />
              </View>
              <View style={gameStyles.pathLinkLegendRow}>
                <View style={gameStyles.pathLinkLegendItem}>
                  <View
                    style={[
                      gameStyles.pathLinkLegendSwatch,
                      { backgroundColor: '#14291f', borderColor: '#4ADE80' },
                    ]}
                  />
                  <Text style={gameStyles.pathLinkLegendText}>{t('pathLink.legendTodo')}</Text>
                </View>
                <View style={gameStyles.pathLinkLegendItem}>
                  <View
                    style={[
                      gameStyles.pathLinkLegendSwatch,
                      { backgroundColor: '#1D4ED8', borderColor: '#fff' },
                    ]}
                  />
                  <Text style={gameStyles.pathLinkLegendText}>{t('pathLink.legendDone')}</Text>
                </View>
                <View style={gameStyles.pathLinkLegendItem}>
                  <View
                    style={[
                      gameStyles.pathLinkLegendSwatch,
                      { backgroundColor: colors.cellWall, borderColor: '#3d2863' },
                    ]}
                  />
                  <Text style={gameStyles.pathLinkLegendText}>{t('pathLink.legendWall')}</Text>
                </View>
                <View style={gameStyles.pathLinkLegendItem}>
                  <View
                    style={[
                      gameStyles.pathLinkLegendSwatch,
                      {
                        backgroundColor: '#2A1F0A',
                        borderColor: colors.cellGoal,
                        borderWidth: 2,
                        borderRadius: 8,
                      },
                    ]}
                  />
                  <Text style={gameStyles.pathLinkLegendText}>{t('pathLink.legendFinish')}</Text>
                </View>
              </View>
            </>
          ) : !demoActive && !level.requireFullBoard ? (
            <View style={gameStyles.pathLinkLegendRow}>
              <View style={gameStyles.pathLinkLegendItem}>
                <View
                  style={[
                    gameStyles.pathLinkLegendSwatch,
                    { backgroundColor: '#152238', borderColor: '#3B82F6' },
                  ]}
                />
                <Text style={gameStyles.pathLinkLegendText}>{t('pathLink.legendWalkable')}</Text>
              </View>
              <View style={gameStyles.pathLinkLegendItem}>
                <View
                  style={[
                    gameStyles.pathLinkLegendSwatch,
                    { backgroundColor: colors.cellWall, borderColor: '#3d2863' },
                  ]}
                />
                <Text style={gameStyles.pathLinkLegendText}>{t('pathLink.legendWall')}</Text>
              </View>
              <View style={gameStyles.pathLinkLegendItem}>
                <View
                  style={[
                    gameStyles.pathLinkLegendSwatch,
                    {
                      backgroundColor: '#2A1F0A',
                      borderColor: colors.cellGoal,
                      borderWidth: 2,
                      borderRadius: 8,
                    },
                  ]}
                />
                <Text style={gameStyles.pathLinkLegendText}>{t('pathLink.legendFinish')}</Text>
              </View>
            </View>
          ) : null}
          <View style={gameStyles.pathLinkHudRow}>
            <Text style={gameStyles.hudText}>
              {t('hud.level', { current: levelNumber, max: maxLevel })}
            </Text>
          </View>
          <View style={gameStyles.progressTrack}>
            <View style={[gameStyles.progressFill, { width: `${(levelNumber / maxLevel) * 100}%` }]} />
          </View>
        </View>

        <View style={gameStyles.boardWrapper}>
          <PathLinkBoard
            level={level}
            path={path}
            boardSize={boardSize}
            onExtend={onExtend}
            enabled={status === 'playing' && !demoActive}
            upcomingCell={demoActive ? demoUpcoming : null}
            showUnvisitedHints={showFillUi}
          />
        </View>

        {(showWatchDemo || demoActive) ? (
          <View style={gameStyles.pathLinkDemoBar}>
            <Pressable
              onPress={demoActive ? onStopDemo : onStartDemo}
              disabled={!demoActive && !showWatchDemo}
              accessibilityRole="button"
              accessibilityLabel={demoActive ? t('pathLink.stopDemo') : t('pathLink.watchDemo')}
              style={({ pressed }) => [
                gameStyles.pathLinkDemoButton,
                demoActive && gameStyles.pathLinkDemoButtonStop,
                !demoActive && !showWatchDemo && gameStyles.buttonDisabled,
                pressed && gameStyles.buttonPressed,
              ]}
            >
              <Text
                style={[
                  gameStyles.pathLinkDemoButtonText,
                  demoActive && gameStyles.pathLinkDemoButtonTextStop,
                ]}
              >
                {demoActive ? t('pathLink.stopDemo') : t('pathLink.watchDemo')}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View style={gameStyles.controlsToolbar}>
          <Pressable
            onPress={onReset}
            accessibilityRole="button"
            accessibilityLabel={t('controls.reset')}
            style={({ pressed }) => [gameStyles.toolbarButton, pressed && gameStyles.buttonPressed]}
          >
            <Text style={gameStyles.toolbarButtonText}>{t('controls.reset')}</Text>
          </Pressable>
          <Pressable
            onPress={onNextLevel}
            disabled={nextDisabled}
            accessibilityRole="button"
            accessibilityLabel={won ? t('game.nextLevel') : t('game.nextLevel')}
            style={({ pressed }) => [
              gameStyles.toolbarButton,
              won && gameStyles.buttonPrimary,
              nextDisabled && gameStyles.buttonDisabled,
              pressed && !nextDisabled && gameStyles.buttonPressed,
            ]}
          >
            <Text style={[gameStyles.toolbarButtonText, won && !nextDisabled && gameStyles.buttonPrimaryText]}>
              {levelNumber >= maxLevel && won ? t('pathLink.allClear') : t('game.nextLevel')}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
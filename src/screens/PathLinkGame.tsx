import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  LayoutChangeEvent,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import MainMenuLink from '../components/MainMenuLink';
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
  levelResolving?: boolean;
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
  levelResolving = false,
  onBackToIntro,
  onReset,
  onNextLevel,
  onExtend,
  onStartDemo,
  onStopDemo,
}: Props) {
  const { t } = useTranslation();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const won = status === 'won' && !demoActive && !demoEnded;
  const nextDisabled = !won || levelNumber >= maxLevel || demoActive || demoEnded;
  const pathLinkTopPadding = Math.max(appliedTopPadding - 12, 0);

  const [chromeHeights, setChromeHeights] = useState({ hud: 248, bottom: 196 });

  const fittedBoardSize = useMemo(() => {
    const maxByWidth = windowWidth - 32;
    const verticalBudget =
      windowHeight -
      pathLinkTopPadding -
      bottomInset -
      chromeHeights.hud -
      chromeHeights.bottom -
      28;
    const maxByHeight = Math.floor(verticalBudget);
    return Math.max(200, Math.min(boardSize, maxByWidth, maxByHeight, 440));
  }, [
    boardSize,
    windowWidth,
    windowHeight,
    pathLinkTopPadding,
    bottomInset,
    chromeHeights.hud,
    chromeHeights.bottom,
  ]);

  const onHudLayout = (event: LayoutChangeEvent) => {
    const next = Math.ceil(event.nativeEvent.layout.height);
    setChromeHeights((prev) => (prev.hud === next ? prev : { ...prev, hud: next }));
  };

  const onBottomChromeLayout = (event: LayoutChangeEvent) => {
    const next = Math.ceil(event.nativeEvent.layout.height);
    setChromeHeights((prev) => (prev.bottom === next ? prev : { ...prev, bottom: next }));
  };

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
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[gameStyles.safeArea, { paddingTop: pathLinkTopPadding }]}
    >
      <View style={gameStyles.gamePlayContainer}>
        <View style={gameStyles.gameHudContainer} onLayout={onHudLayout}>
          <Text style={gameStyles.gameHudTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
            {t('pathLink.title')}
          </Text>
          <Text
            style={[
              gameStyles.gameHudSubtitle,
              won && gameStyles.pathLinkSubtitleWin,
              (demoActive || demoEnded) && gameStyles.pathLinkSubtitleDemo,
            ]}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {subtitle}
          </Text>

          <View style={gameStyles.gameLevelBlock}>
            <View style={gameStyles.gameLevelRow}>
              <Text style={gameStyles.gameHudStatCompact}>
                {t('hud.level', { current: levelNumber, max: maxLevel })}
              </Text>
            </View>
            <View style={gameStyles.gameLevelProgressTrack}>
              <View style={[gameStyles.progressFill, { width: `${(levelNumber / maxLevel) * 100}%` }]} />
            </View>
          </View>

          {demoActive ? (
            <Text style={[gameStyles.gameHudSubtitle, { marginTop: 4 }]}>{t('pathLink.demoHintRelax')}</Text>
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
        </View>

        <View style={gameStyles.gameBoardWrapper}>
          <PathLinkBoard
            level={level}
            path={path}
            boardSize={fittedBoardSize}
            onExtend={onExtend}
            enabled={status === 'playing' && !demoActive && !levelResolving}
            upcomingCell={demoActive ? demoUpcoming : null}
            showUnvisitedHints={showFillUi}
          />
          {levelResolving ? (
            <View style={gameStyles.pathLinkBoardLoading} pointerEvents="none">
              <ActivityIndicator size="large" color={colors.accent} />
            </View>
          ) : null}
        </View>

        <View style={gameStyles.gameBottomChrome} onLayout={onBottomChromeLayout}>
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

          <MainMenuLink onPress={onBackToIntro} />
        </View>
      </View>
    </SafeAreaView>
  );
}
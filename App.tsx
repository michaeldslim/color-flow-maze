import { StatusBar } from 'expo-status-bar';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import Fireworks from './Fireworks';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import useGame from './src/useGame';
import { getRoundCompleteTitle } from './src/difficulty';
import i18n, { initI18n } from './src/i18n';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Text,
  useWindowDimensions,
  View,
  StatusBar as RNStatusBar,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Intro from './src/screens/Intro';
import SettingsScreen from './src/screens/SettingsScreen';
import PathLinkGame from './src/screens/PathLinkGame';
import Board from './src/components/Board';
import HUD from './src/components/HUD';
import Controls from './src/components/Controls';
import RoundCompleteModal from './src/components/RoundCompleteModal';
import PathLinkCompleteModal from './src/components/PathLinkCompleteModal';
import { useSoundEnabled, useMoveLimitEnabled, useGameMode, usePathLinkWatchDemoEnabled } from './src/settings';
import usePathLinkGame from './src/usePathLinkGame';
import { gameStyles } from './src/theme';
import { type TDirection, type TGameStatus } from './gameLogic';
import { FIREWORKS_DURATION_MS, LEVEL_CLEAR_ADVANCE_MS } from './src/constants';

function AppContent() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const introBottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 24 : 12) + 12;
  /** System bottom inset only (board layout math; screen uses SafeAreaView bottom edge). */
  const gameBottomInset = insets.bottom;
  const topPadding = Math.max(insets.top, Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) : 0);
  const SHIFT_UP = 15;
  const appliedTopPadding = Math.max(topPadding - SHIFT_UP, 0);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const boardSize = useMemo(() => {
    const maxByWidth = windowWidth - 32;
    const reservedVertical = appliedTopPadding + gameBottomInset + 210;
    const maxByHeight = windowHeight - reservedVertical;
    return Math.max(248, Math.floor(Math.min(maxByWidth, maxByHeight, 440)));
  }, [windowWidth, windowHeight, appliedTopPadding, gameBottomInset]);

  const { soundEnabled, toggleSound } = useSoundEnabled();
  const { moveLimitEnabled: moveLimitSettingEnabled, toggleMoveLimit } = useMoveLimitEnabled();
  const { gameMode, setGameMode, isLoaded: isGameModeLoaded } = useGameMode();
  const {
    pathLinkWatchDemoEnabled,
    togglePathLinkWatchDemo,
    isLoaded: isPathLinkWatchDemoSettingLoaded,
  } = usePathLinkWatchDemoEnabled();
  const pathLink = usePathLinkGame({
    watchDemoEnabled: pathLinkWatchDemoEnabled,
    watchDemoSettingLoaded: isPathLinkWatchDemoSettingLoaded,
  });

  const {
    screen,
    hasResumeProgress,
    roundNumber,
    roundsCompleted,
    roundConfig,
    moveLimitEnabled,
    levelTimeSeconds,
    level,
    levelNumber,
    gameCompleted,
    isProgressLoaded,
    position,
    status,
    lossReason,
    undosUsed,
    movesUsed,
    secondsLeft,
    trail,
    history,
    reset,
    newLevel,
    restartGame,
    replayCurrentRound,
    advanceRound,
    continueGame,
    startNewGame,
    backToIntro,
    undo,
    attemptMove,
  } = useGame({ moveLimitEnabled: moveLimitSettingEnabled });

  const { grid, goal, moveLimit, requiredCells = [] } = level;
  const { undoLimit, timerEnabled, showUndo, maxLevel } = roundConfig;

  const [introOverlay, setIntroOverlay] = useState<'settings' | null>(null);

  const [showFireworks, setShowFireworks] = useState<boolean>(false);
  const [pathLinkShowFireworks, setPathLinkShowFireworks] = useState<boolean>(false);
  const [showResetHintInline, setShowResetHintInline] = useState<boolean>(false);
  const prevGameCompletedRef = useRef<boolean>(false);
  const prevPathLinkRunCompletedRef = useRef<boolean>(false);
  const pathLinkCelebrationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastStatusRef = useRef<TGameStatus>('playing');

  const winPlayer = useAudioPlayer(require('./assets/sounds/win.mp3'));
  const congratsPlayer = useAudioPlayer(require('./assets/sounds/congrats.mp3'));

  const boardShakeX = useRef(new Animated.Value(0)).current;
  const playerScale = useRef(new Animated.Value(1)).current;
  const goalPulse = useRef(new Animated.Value(0)).current;
  const timerPulse = useRef(new Animated.Value(0)).current;
  const winFlashOpacity = useRef(new Animated.Value(0)).current;
  const boardFadeOpacity = useRef(new Animated.Value(1)).current;
  const pendingBoardFadeRef = useRef<boolean>(false);
  const lastTimerWarningTickRef = useRef<number>(levelTimeSeconds + 1);
  const hasShownResetHintInlineRef = useRef<boolean>(false);
  const didTriggerResetLongPressRef = useRef<boolean>(false);

  const fadeInBoard = () => {
    boardFadeOpacity.stopAnimation();
    boardFadeOpacity.setValue(0);
    Animated.timing(boardFadeOpacity, {
      toValue: 1,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const goToNextLevel = useCallback(() => {
    if (levelNumber >= maxLevel) return;
    pendingBoardFadeRef.current = true;
    newLevel();
  }, [levelNumber, maxLevel, newLevel]);

  useLayoutEffect(() => {
    if (!pendingBoardFadeRef.current) return;
    pendingBoardFadeRef.current = false;
    fadeInBoard();
  }, [levelNumber]);

  const shakeBoard = () => {
    boardShakeX.stopAnimation();
    boardShakeX.setValue(0);
    Animated.sequence([
      Animated.timing(boardShakeX, { toValue: 8, duration: 40, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(boardShakeX, { toValue: -8, duration: 40, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(boardShakeX, { toValue: 6, duration: 35, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(boardShakeX, { toValue: -6, duration: 35, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(boardShakeX, { toValue: 0, duration: 50, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  };

  const showResetHintInlineOnce = () => {
    if (hasShownResetHintInlineRef.current) return;
    hasShownResetHintInlineRef.current = true;
    setShowResetHintInline(true);
  };

  const handleResetPress = () => {
    if (didTriggerResetLongPressRef.current) {
      didTriggerResetLongPressRef.current = false;
      return;
    }
    reset();
    showResetHintInlineOnce();
  };

  const handleResetLongPress = () => {
    didTriggerResetLongPressRef.current = true;
    restartGame();
  };

  useEffect(() => {
    if (!showResetHintInline) return;
    const timeoutId = setTimeout(() => setShowResetHintInline(false), 1800);
    return () => clearTimeout(timeoutId);
  }, [showResetHintInline]);

  useEffect(() => {
    if (screen !== 'game') {
      goalPulse.stopAnimation();
      goalPulse.setValue(0);
      return;
    }

    goalPulse.stopAnimation();
    goalPulse.setValue(0);

    const goalPulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(goalPulse, { toValue: 1, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(goalPulse, { toValue: 0, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
    );

    goalPulseLoop.start();
    return () => {
      goalPulseLoop.stop();
      goalPulse.stopAnimation();
    };
  }, [goalPulse, levelNumber, screen]);

  const pulsePlayer = (strength: 'move' | 'win') => {
    playerScale.stopAnimation();
    playerScale.setValue(1);
    const peak = strength === 'win' ? 1.28 : 1.16;
    Animated.sequence([
      Animated.timing(playerScale, {
        toValue: peak,
        duration: strength === 'win' ? 140 : 90,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(playerScale, {
        toValue: 1,
        duration: strength === 'win' ? 180 : 120,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  };

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true });
  }, []);

  useEffect(() => {
    if (!timerEnabled) return;

    const shouldWarn = screen === 'game' && status === 'playing' && secondsLeft > 0 && secondsLeft <= 10;
    if (!shouldWarn) {
      timerPulse.stopAnimation();
      timerPulse.setValue(0);
      lastTimerWarningTickRef.current = levelTimeSeconds + 1;
      return;
    }

    timerPulse.stopAnimation();
    timerPulse.setValue(0);
    Animated.sequence([
      Animated.timing(timerPulse, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(timerPulse, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();

    if (secondsLeft % 2 === 0 && lastTimerWarningTickRef.current !== secondsLeft) {
      lastTimerWarningTickRef.current = secondsLeft;
    }
  }, [screen, status, secondsLeft, timerPulse, timerEnabled, levelTimeSeconds]);

  useEffect(() => {
    if (gameCompleted && !prevGameCompletedRef.current) {
      setShowFireworks(true);
      setTimeout(() => setShowFireworks(false), FIREWORKS_DURATION_MS);
    }
    prevGameCompletedRef.current = gameCompleted;
  }, [gameCompleted]);

  const clearPathLinkCelebrationTimeout = useCallback(() => {
    if (pathLinkCelebrationTimeoutRef.current !== null) {
      clearTimeout(pathLinkCelebrationTimeoutRef.current);
      pathLinkCelebrationTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearPathLinkCelebrationTimeout();
  }, [clearPathLinkCelebrationTimeout]);

  useEffect(() => {
    if (gameMode !== 'pathLink') {
      prevPathLinkRunCompletedRef.current = false;
      return;
    }
    if (pathLink.runCompleted && !prevPathLinkRunCompletedRef.current) {
      setPathLinkShowFireworks(true);
      clearPathLinkCelebrationTimeout();
      if (soundEnabled) {
        setTimeout(() => {
          congratsPlayer.seekTo(0);
          congratsPlayer.play();
        }, 350);
      }
      pathLinkCelebrationTimeoutRef.current = setTimeout(() => {
        pathLinkCelebrationTimeoutRef.current = null;
        setPathLinkShowFireworks(false);
        pathLink.completeRunCelebration();
      }, FIREWORKS_DURATION_MS);
    }
    if (!pathLink.runCompleted) {
      setPathLinkShowFireworks(false);
    }
    prevPathLinkRunCompletedRef.current = pathLink.runCompleted;
  }, [
    gameMode,
    pathLink.runCompleted,
    pathLink.completeRunCelebration,
    soundEnabled,
    congratsPlayer,
    clearPathLinkCelebrationTimeout,
  ]);

  useEffect(() => {
    if (gameMode === 'pathLink') return;
    const last = lastStatusRef.current;
    if (last !== 'won' && status === 'won') {
      winFlashOpacity.stopAnimation();
      winFlashOpacity.setValue(0);
      Animated.sequence([
        Animated.timing(winFlashOpacity, { toValue: 0.34, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(winFlashOpacity, { toValue: 0, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start();

      if (soundEnabled) {
        winPlayer.seekTo(0);
        winPlayer.play();
      }

      if (levelNumber >= maxLevel && soundEnabled) {
        setTimeout(() => {
          congratsPlayer.seekTo(0);
          congratsPlayer.play();
        }, 350);
      }
    }

    lastStatusRef.current = status;
  }, [gameMode, status, levelNumber, winFlashOpacity, soundEnabled, winPlayer, congratsPlayer]);

  useEffect(() => {
    if (gameMode === 'pathLink') return;
    if (status !== 'won' || gameCompleted) return;
    const id = setTimeout(() => goToNextLevel(), LEVEL_CLEAR_ADVANCE_MS);
    return () => clearTimeout(id);
  }, [gameMode, status, gameCompleted, goToNextLevel]);

  const handleAttemptMove = (direction: TDirection) => {
    const result = attemptMove(direction);
    if (!result) return;
    if (result.blocked) {
      shakeBoard();
      return;
    }
    if (result.didWin) {
      pulsePlayer('win');
      return;
    }
    pulsePlayer('move');
  };

  const headerText = gameCompleted
    ? getRoundCompleteTitle(roundNumber)
    : status === 'won'
      ? t('game.stageClear')
      : status === 'lost'
        ? lossReason === 'moves'
          ? t('game.outOfMoves')
          : t('game.timeUp')
        : t('game.useDpad');

  const isLost = status === 'lost';
  const nextLabel = isLost ? t('game.tryAgain') : t('game.nextLevel');
  const nextDisabled = !isLost && status !== 'won';
  const handleNextAction = () => {
    if (isLost) {
      reset();
      return;
    }
    goToNextLevel();
  };

  const isTimerWarning = timerEnabled && status === 'playing' && secondsLeft > 0 && secondsLeft <= 10;
  const isTimerCritical = isTimerWarning && secondsLeft <= 5;

  const onIntroContinue = useCallback(() => {
    if (gameMode === 'pathLink') pathLink.continueGame();
    else continueGame();
  }, [gameMode, pathLink, continueGame]);

  const onIntroNewGame = useCallback(() => {
    if (gameMode === 'pathLink') pathLink.startNewGame();
    else startNewGame();
  }, [gameMode, pathLink, startNewGame]);

  const handlePathLinkExtend = useCallback(
    (pos: { row: number; col: number }) => {
      const result = pathLink.extendTo(pos);
      if (!result.ok) return;
      if (!result.won) return;
      if (soundEnabled && !pathLink.demoActive) {
        winPlayer.seekTo(0);
        winPlayer.play();
      }
    },
    [pathLink, soundEnabled, winPlayer],
  );

  const handlePathLinkPlayAgain = useCallback(() => {
    clearPathLinkCelebrationTimeout();
    setPathLinkShowFireworks(false);
    pathLink.dismissRunCompleted();
    pathLink.startNewGame();
  }, [clearPathLinkCelebrationTimeout, pathLink]);

  const handlePathLinkCompleteMenu = useCallback(() => {
    clearPathLinkCelebrationTimeout();
    setPathLinkShowFireworks(false);
    pathLink.completeRunCelebration();
  }, [clearPathLinkCelebrationTimeout, pathLink]);

  const openMainMenu = useCallback(() => {
    if (gameMode === 'pathLink') {
      clearPathLinkCelebrationTimeout();
      setPathLinkShowFireworks(false);
      pathLink.backToIntro();
      return;
    }
    backToIntro();
  }, [gameMode, pathLink, backToIntro, clearPathLinkCelebrationTimeout]);

  const introHasResume = gameMode === 'pathLink' ? pathLink.hasResumeProgress : hasResumeProgress;
  const introLevelNumber = gameMode === 'pathLink' ? pathLink.levelNumber : levelNumber;
  const showIntro = gameMode === 'pathLink' ? pathLink.screen === 'intro' : screen === 'intro';

  useEffect(() => {
    if (!showIntro) setIntroOverlay(null);
  }, [showIntro]);

  if (
    !isProgressLoaded ||
    !pathLink.isLoaded ||
    !isGameModeLoaded ||
    !isPathLinkWatchDemoSettingLoaded
  ) {
    return (
      <SafeAreaView style={[gameStyles.safeArea, { paddingTop: appliedTopPadding }]}>
        <View style={[gameStyles.container, gameStyles.loadingContainer]}>
          <ActivityIndicator size="large" color="#ffffff" />
          <Text style={gameStyles.subtitle}>{t('app.loading')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (showIntro) {
    if (introOverlay === 'settings') {
      return (
        <SettingsScreen
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          moveLimitEnabled={moveLimitSettingEnabled}
          onToggleMoveLimit={toggleMoveLimit}
          showMoveLimitToggle={roundNumber === 1}
          gameMode={gameMode}
          onSelectGameMode={setGameMode}
          pathLinkWatchDemoEnabled={pathLinkWatchDemoEnabled}
          onTogglePathLinkWatchDemo={togglePathLinkWatchDemo}
          roundNumber={roundNumber}
          onBack={() => setIntroOverlay(null)}
        />
      );
    }
    return (
      <Intro
        hasResumeProgress={introHasResume}
        levelNumber={introLevelNumber}
        continueGame={onIntroContinue}
        startNewGame={onIntroNewGame}
        bottomInset={introBottomInset}
        gameMode={gameMode}
        onSelectGameMode={setGameMode}
        onOpenSettings={() => setIntroOverlay('settings')}
      />
    );
  }

  if (gameMode === 'pathLink') {
    const pathLinkCelebrationActive =
      pathLink.runCompleted && pathLink.screen === 'game' && !pathLink.demoActive;
    return (
      <View style={gameStyles.gamePlayContainer}>
        <PathLinkGame
          appliedTopPadding={appliedTopPadding}
          bottomInset={gameBottomInset}
          boardSize={boardSize}
          level={pathLink.level}
          levelNumber={pathLink.levelNumber}
          maxLevel={pathLink.maxLevel}
          path={pathLink.path}
          status={pathLink.status}
          demoActive={pathLink.demoActive}
          showWatchDemo={pathLink.showWatchDemo}
          demoProgress={pathLink.demoProgress}
          demoUpcoming={pathLink.demoUpcoming}
          demoUpcomingOrder={pathLink.demoUpcomingOrder}
          demoEnded={pathLink.demoEnded}
          demoIsFullClear={pathLink.demoIsFullClear}
          levelResolving={pathLink.isLevelResolving}
          onBackToIntro={openMainMenu}
          onReset={pathLink.resetLevel}
          onNextLevel={pathLink.nextLevel}
          onExtend={handlePathLinkExtend}
          onStartDemo={pathLink.startDemo}
          onStopDemo={pathLink.stopDemo}
        />
        <Fireworks visible={pathLinkShowFireworks} />
        <PathLinkCompleteModal
          visible={pathLinkCelebrationActive}
          maxLevel={pathLink.maxLevel}
          onPlayAgain={handlePathLinkPlayAgain}
          onBackToIntro={handlePathLinkCompleteMenu}
        />
      </View>
    );
  }

  const mazeTopPadding = Math.max(appliedTopPadding - 12, 0);

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[gameStyles.safeArea, { paddingTop: mazeTopPadding }]}
    >
      <View style={gameStyles.gamePlayContainer}>
        <HUD
          title={t('settings.gameModeMaze')}
          subtitle={headerText}
          levelNumber={levelNumber}
          maxLevel={maxLevel}
          movesUsed={movesUsed}
          moveLimit={moveLimit}
          moveLimitEnabled={moveLimitEnabled}
          timerEnabled={timerEnabled}
          secondsLeft={secondsLeft}
          isTimerWarning={isTimerWarning}
          isTimerCritical={isTimerCritical}
          timerPulse={timerPulse}
        />

        <View style={gameStyles.gameBoardWrapper}>
          <View style={[gameStyles.boardSlot, { width: boardSize, height: boardSize }]}>
            <Animated.View style={[gameStyles.boardFadeWrap, { opacity: boardFadeOpacity }]}>
              <Board
                grid={grid}
                position={position}
                trail={trail}
                goal={goal}
                requiredCells={requiredCells}
                playerScale={playerScale}
                goalPulse={goalPulse}
                boardShakeX={boardShakeX}
                winFlashOpacity={winFlashOpacity}
                onSwipeMove={handleAttemptMove}
                swipeEnabled={status === 'playing'}
              />
            </Animated.View>
          </View>
        </View>

        <View style={gameStyles.gameBottomChrome}>
          <Controls
            undo={undo}
            undoDisabled={(!isLost && status !== 'playing') || history.length === 0 || undosUsed >= undoLimit}
            undoCountRemaining={Math.max(0, undoLimit - undosUsed)}
            showUndo={showUndo}
            handleResetPress={handleResetPress}
            handleResetLongPress={handleResetLongPress}
            showResetHintInline={showResetHintInline}
            onNextLevel={handleNextAction}
            nextDisabled={nextDisabled}
            nextLabel={nextLabel}
            nextHighlighted={isLost}
            onOpenMainMenu={openMainMenu}
          />
        </View>

        <StatusBar style="light" />
        <Fireworks visible={showFireworks} />
        <RoundCompleteModal
          visible={gameCompleted}
          roundNumber={roundNumber}
          roundsCompleted={roundsCompleted}
          onAdvanceRound={advanceRound}
          onPlayAgain={roundNumber === 1 ? restartGame : replayCurrentRound}
          onBackToIntro={backToIntro}
        />
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  const [i18nReady, setI18nReady] = useState(false);

  useEffect(() => {
    void initI18n().then(() => setI18nReady(true));
  }, []);

  if (!i18nReady) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={gameStyles.safeArea}>
          <View style={[gameStyles.container, gameStyles.loadingContainer]}>
            <ActivityIndicator size="large" color="#ffffff" />
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <I18nextProvider i18n={i18n}>
      <SafeAreaProvider>
        <AppContent />
      </SafeAreaProvider>
    </I18nextProvider>
  );
}

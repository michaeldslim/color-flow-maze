import React from 'react';
import { Animated, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { gameStyles } from '../theme';

type Props = {
  title: string;
  subtitle: string;
  levelNumber: number;
  maxLevel: number;
  movesUsed: number;
  moveLimit: number;
  moveLimitEnabled: boolean;
  timerEnabled: boolean;
  secondsLeft: number;
  isTimerWarning: boolean;
  isTimerCritical: boolean;
  timerPulse: Animated.Value;
};

const HUD: React.FC<Props> = ({
  title,
  subtitle,
  levelNumber,
  maxLevel,
  movesUsed,
  moveLimit,
  moveLimitEnabled,
  timerEnabled,
  secondsLeft,
  isTimerWarning,
  isTimerCritical,
  timerPulse,
}) => {
  const { t } = useTranslation();
  const movesRemaining = Math.max(0, moveLimit - movesUsed);
  const progress = Math.min(1, levelNumber / maxLevel);
  const isCompactHud = moveLimitEnabled && timerEnabled;
  const showStatsRow = moveLimitEnabled || timerEnabled;

  const renderTimer = () => (
    <Animated.Text
      accessibilityLabel={t('hud.timeA11y', { seconds: secondsLeft })}
      style={[
        gameStyles.gameHudStatCompact,
        isCompactHud && gameStyles.hudTextCompact,
        isTimerWarning && gameStyles.hudTimeWarning,
        isTimerCritical && gameStyles.hudTimeCritical,
        isTimerWarning && {
          transform: [
            {
              scale: timerPulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }),
            },
          ],
        },
      ]}
    >
      {t('hud.time', { seconds: secondsLeft })}
    </Animated.Text>
  );

  const statTextStyle = [gameStyles.gameHudStatCompact, isCompactHud && gameStyles.hudTextCompact];

  return (
    <View style={gameStyles.gameHudContainer}>
      <Text style={gameStyles.gameHudTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
        {title}
      </Text>
      <Text
        style={gameStyles.gameHudSubtitle}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
      >
        {subtitle}
      </Text>

      <View style={gameStyles.gameLevelBlock}>
        <View style={gameStyles.gameLevelRow}>
          <Text
            style={gameStyles.gameHudStatCompact}
            accessibilityLabel={t('hud.levelA11y', { current: levelNumber, max: maxLevel })}
          >
            {t('hud.level', { current: levelNumber, max: maxLevel })}
          </Text>
        </View>
        <View
          style={gameStyles.gameLevelProgressTrack}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: maxLevel, now: levelNumber }}
        >
          <View style={[gameStyles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
      </View>

      {showStatsRow ? (
        <View style={[gameStyles.gameHudStatsRow, isCompactHud && gameStyles.hudRowCompact]}>
          {moveLimitEnabled ? (
            <Text
              style={statTextStyle}
              accessibilityLabel={t('hud.movesA11y', { remaining: movesRemaining, limit: moveLimit })}
            >
              {t('hud.moves', { remaining: movesRemaining, limit: moveLimit })}
            </Text>
          ) : null}
          {timerEnabled ? renderTimer() : null}
        </View>
      ) : null}
    </View>
  );
};

export default HUD;
import React from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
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
  onOpenMainMenu?: () => void;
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
  onOpenMainMenu,
}) => {
  const { t } = useTranslation();
  const movesRemaining = Math.max(0, moveLimit - movesUsed);
  const progress = Math.min(1, levelNumber / maxLevel);
  const isCompactHud = moveLimitEnabled && timerEnabled;

  const renderTimer = () => (
    <Animated.Text
      accessibilityLabel={t('hud.timeA11y', { seconds: secondsLeft })}
      style={[
        gameStyles.hudText,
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

  const statTextStyle = [gameStyles.hudText, isCompactHud && gameStyles.hudTextCompact];

  return (
    <>
      <View style={gameStyles.hudHeaderRow}>
        <View style={gameStyles.hudHeaderSide} />
        <View style={gameStyles.hudHeaderCenter}>
          <Text style={gameStyles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
            {title}
          </Text>
        </View>
        <View style={gameStyles.hudHeaderSide}>
          {onOpenMainMenu ? (
            <Pressable
              onPress={onOpenMainMenu}
              accessibilityRole="button"
              accessibilityLabel={t('game.mainMenu')}
              hitSlop={8}
            >
              <Text style={gameStyles.pathLinkMenuLink}>{t('game.mainMenu')}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      <Text style={gameStyles.subtitle}>{subtitle}</Text>

      <View style={gameStyles.hudContainer}>
        <View style={[gameStyles.hudRow, isCompactHud && gameStyles.hudRowCompact]}>
          <View style={[gameStyles.hudStatCluster, isCompactHud && gameStyles.hudRowCompact]}>
            <Text
              style={statTextStyle}
              accessibilityLabel={t('hud.levelA11y', { current: levelNumber, max: maxLevel })}
            >
              {t('hud.level', { current: levelNumber, max: maxLevel })}
            </Text>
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
        </View>

        <View
          style={gameStyles.progressTrack}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: maxLevel, now: levelNumber }}
        >
          <View style={[gameStyles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
      </View>
    </>
  );
};

export default HUD;

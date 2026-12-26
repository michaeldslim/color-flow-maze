import React, { useMemo } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, View, Text, Pressable, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar as RNStatusBar } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getInstructionItems } from '../gameInstructions';
import { APP_VERSION } from '../constants';
import LangToggle from '../components/LangToggle';
import { introStyles } from '../theme';
import type { TGameMode } from '../settings';

type Props = {
  hasResumeProgress: boolean;
  levelNumber: number;
  roundNumber: number;
  continueGame: () => void;
  startNewGame: () => void;
  bottomInset: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  moveLimitEnabled: boolean;
  onToggleMoveLimit: () => void;
  showMoveLimitToggle: boolean;
  gameMode: TGameMode;
  onSelectGameMode: (mode: TGameMode) => void;
  pathLinkWatchDemoEnabled: boolean;
  onTogglePathLinkWatchDemo: () => void;
};

export default function Intro({
  hasResumeProgress,
  levelNumber,
  roundNumber,
  continueGame,
  startNewGame,
  bottomInset,
  soundEnabled,
  onToggleSound,
  moveLimitEnabled,
  onToggleMoveLimit,
  showMoveLimitToggle,
  gameMode,
  onSelectGameMode,
  pathLinkWatchDemoEnabled,
  onTogglePathLinkWatchDemo,
}: Props) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) : 0);
  const SHIFT_UP = 15;
  const appliedTopPadding = Math.max(topPadding - SHIFT_UP, 0);
  const instructionItems = useMemo(() => {
    if (gameMode === 'pathLink') {
      const items = t('pathLink.instructions', { returnObjects: true });
      return Array.isArray(items) ? (items as string[]) : [];
    }
    return getInstructionItems(roundNumber);
  }, [gameMode, roundNumber, t, i18n.language]);
  return (
    <SafeAreaView style={[introStyles.safeArea, { paddingTop: appliedTopPadding }]}>
      <View style={introStyles.introHeader}>
        <View style={introStyles.introHeaderTopRow}>
          <View style={introStyles.introHeaderSide} />
          <View style={introStyles.introHeaderCenter}>
            <Text style={introStyles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              {t('app.title')}
            </Text>
            <Text style={introStyles.subtitle} numberOfLines={1}>
              {gameMode === 'pathLink' ? t('pathLink.title') : t('app.subtitle')}
            </Text>
          </View>
          <View style={introStyles.introHeaderSide}>
            <LangToggle horizontal compact style={introStyles.introHeaderLang} />
          </View>
        </View>
      </View>

      <ScrollView
        style={introStyles.introBody}
        contentContainerStyle={[introStyles.introScrollContent, { paddingBottom: 16 }]}
        alwaysBounceVertical
        showsVerticalScrollIndicator={false}
      >
        <View style={introStyles.introCard}>
          <Text style={introStyles.introSectionTitle}>{t('intro.howToPlay')}</Text>
          {instructionItems.map((item, index) => (
            <Text key={index} style={introStyles.introText}>
              {item}
            </Text>
          ))}
        </View>

        <View style={introStyles.settingsCard}>
          <View style={introStyles.settingsRow}>
            <Text style={introStyles.settingsLabel}>{t('intro.gameModeLabel')}</Text>
            <View style={introStyles.gameModeRow}>
              <Pressable
                onPress={() => onSelectGameMode('maze')}
                accessibilityRole="button"
                accessibilityState={{ selected: gameMode === 'maze' }}
                style={({ pressed }) => [
                  introStyles.gameModeOption,
                  gameMode === 'maze' ? introStyles.gameModeOptionOn : introStyles.gameModeOptionOff,
                  pressed && introStyles.buttonPressed,
                ]}
              >
                <Text
                  style={[
                    introStyles.gameModeOptionText,
                    gameMode === 'maze' && introStyles.gameModeOptionTextOn,
                  ]}
                >
                  {t('intro.gameModeMaze')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => onSelectGameMode('pathLink')}
                accessibilityRole="button"
                accessibilityState={{ selected: gameMode === 'pathLink' }}
                style={({ pressed }) => [
                  introStyles.gameModeOption,
                  gameMode === 'pathLink' ? introStyles.gameModeOptionOn : introStyles.gameModeOptionOff,
                  pressed && introStyles.buttonPressed,
                ]}
              >
                <Text
                  style={[
                    introStyles.gameModeOptionText,
                    gameMode === 'pathLink' && introStyles.gameModeOptionTextOn,
                  ]}
                >
                  {t('intro.gameModePathLink')}
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={[introStyles.settingsRow, introStyles.settingsRowBorder]}>
            <Text style={introStyles.settingsLabel}>{t('intro.soundLabel')}</Text>
            <Pressable
              onPress={onToggleSound}
              accessibilityRole="switch"
              accessibilityState={{ checked: soundEnabled }}
              accessibilityLabel={`${t('intro.soundLabel')}, ${soundEnabled ? t('intro.soundOn') : t('intro.soundOff')}`}
              style={({ pressed }) => [
                introStyles.settingsToggle,
                soundEnabled ? introStyles.settingsToggleOn : introStyles.settingsToggleOff,
                pressed && introStyles.buttonPressed,
              ]}
            >
              <Text style={[introStyles.settingsToggleText, soundEnabled && introStyles.settingsToggleTextOn]}>
                {soundEnabled ? t('intro.soundOn') : t('intro.soundOff')}
              </Text>
            </Pressable>
          </View>

          {gameMode === 'pathLink' ? (
            <View style={[introStyles.settingsRow, introStyles.settingsRowBorder]}>
              <Text style={introStyles.settingsLabel}>{t('pathLink.watchDemoSetting.label')}</Text>
              <Pressable
                onPress={onTogglePathLinkWatchDemo}
                accessibilityRole="switch"
                accessibilityState={{ checked: pathLinkWatchDemoEnabled }}
                accessibilityLabel={`${t('pathLink.watchDemoSetting.label')}, ${pathLinkWatchDemoEnabled ? t('pathLink.watchDemoSetting.on') : t('pathLink.watchDemoSetting.off')}`}
                style={({ pressed }) => [
                  introStyles.settingsToggle,
                  pathLinkWatchDemoEnabled ? introStyles.settingsToggleOn : introStyles.settingsToggleOff,
                  pressed && introStyles.buttonPressed,
                ]}
              >
                <Text
                  style={[
                    introStyles.settingsToggleText,
                    pathLinkWatchDemoEnabled && introStyles.settingsToggleTextOn,
                  ]}
                >
                  {pathLinkWatchDemoEnabled
                    ? t('pathLink.watchDemoSetting.on')
                    : t('pathLink.watchDemoSetting.off')}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {showMoveLimitToggle && gameMode === 'maze' ? (
            <View style={[introStyles.settingsRow, introStyles.settingsRowBorder]}>
              <Text style={introStyles.settingsLabel}>{t('intro.moveLimitLabel')}</Text>
              <Pressable
                onPress={onToggleMoveLimit}
                accessibilityRole="switch"
                accessibilityState={{ checked: moveLimitEnabled }}
                accessibilityLabel={`${t('intro.moveLimitLabel')}, ${moveLimitEnabled ? t('intro.moveLimitOn') : t('intro.moveLimitOff')}`}
                style={({ pressed }) => [
                  introStyles.settingsToggle,
                  moveLimitEnabled ? introStyles.settingsToggleOn : introStyles.settingsToggleOff,
                  pressed && introStyles.buttonPressed,
                ]}
              >
                <Text
                  style={[introStyles.settingsToggleText, moveLimitEnabled && introStyles.settingsToggleTextOn]}
                >
                  {moveLimitEnabled ? t('intro.moveLimitOn') : t('intro.moveLimitOff')}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        <StatusBar style="light" />
      </ScrollView>

      <View style={[introStyles.introFooter, { paddingBottom: Math.max(bottomInset, 12) }]}>
        <Pressable
          onPress={continueGame}
          disabled={!hasResumeProgress}
          accessibilityRole="button"
          style={({ pressed }) => [
            introStyles.primaryButton,
            introStyles.introSecondaryButton,
            !hasResumeProgress && introStyles.buttonDisabled,
            pressed && hasResumeProgress && introStyles.buttonPressed,
          ]}
        >
          <Text style={[introStyles.primaryButtonText, hasResumeProgress && introStyles.resumePrimaryButtonText]}>
            {hasResumeProgress ? t('intro.continueFromLevel', { level: levelNumber }) : t('intro.continue')}
          </Text>
        </Pressable>

        <Pressable
          onPress={startNewGame}
          accessibilityRole="button"
          style={({ pressed }) => [introStyles.button, introStyles.introSecondaryButton, pressed && introStyles.buttonPressed]}
        >
          <Text style={introStyles.buttonText}>{t('intro.newGame')}</Text>
        </Pressable>

        <Text style={introStyles.introVersion} accessibilityLabel={`Version ${APP_VERSION}`}>
          v{APP_VERSION}
        </Text>
      </View>
    </SafeAreaView>
  );
}
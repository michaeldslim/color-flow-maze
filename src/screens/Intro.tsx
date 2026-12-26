import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { Platform, Pressable, Text, View, StatusBar as RNStatusBar } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import IntroLogo from '../components/IntroLogo';
import { introStyles } from '../theme';
import type { TGameMode } from '../settings';

type Props = {
  hasResumeProgress: boolean;
  levelNumber: number;
  continueGame: () => void;
  startNewGame: () => void;
  bottomInset: number;
  gameMode: TGameMode;
  onSelectGameMode: (mode: TGameMode) => void;
  onOpenSettings: () => void;
};

export default function Intro({
  hasResumeProgress,
  levelNumber,
  continueGame,
  startNewGame,
  bottomInset,
  gameMode,
  onSelectGameMode,
  onOpenSettings,
}: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) : 0);
  const SHIFT_UP = 15;
  const appliedTopPadding = Math.max(topPadding - SHIFT_UP, 0);

  return (
    <SafeAreaView style={[introStyles.safeArea, { paddingTop: appliedTopPadding }]}>
      <View style={[introStyles.introHero, { paddingBottom: Math.max(bottomInset, 20) }]}>
        <IntroLogo gameMode={gameMode} />
        <Text style={introStyles.introTitleHero} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85}>
          {t('app.title')}
        </Text>
        <Text style={introStyles.introTagline}>{t('intro.tagline')}</Text>

        <View style={introStyles.introModeBlock}>
          <Text style={introStyles.introModeHeading}>{t('settings.gameModeLabel')}</Text>
          <View style={introStyles.introGameModeRow}>
            <Pressable
              onPress={() => onSelectGameMode('maze')}
              accessibilityRole="button"
              accessibilityState={{ selected: gameMode === 'maze' }}
              style={({ pressed }) => [
                introStyles.introGameModeOption,
                gameMode === 'maze' ? introStyles.introGameModeOptionOn : introStyles.introGameModeOptionOff,
                pressed && introStyles.buttonPressed,
              ]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.9}
                style={[
                  introStyles.introGameModeOptionText,
                  gameMode === 'maze' && introStyles.introGameModeOptionTextOn,
                ]}
              >
                {t('settings.gameModeMaze')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onSelectGameMode('pathLink')}
              accessibilityRole="button"
              accessibilityState={{ selected: gameMode === 'pathLink' }}
              style={({ pressed }) => [
                introStyles.introGameModeOption,
                gameMode === 'pathLink' ? introStyles.introGameModeOptionOn : introStyles.introGameModeOptionOff,
                pressed && introStyles.buttonPressed,
              ]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.9}
                style={[
                  introStyles.introGameModeOptionText,
                  gameMode === 'pathLink' && introStyles.introGameModeOptionTextOn,
                ]}
              >
                {t('settings.gameModePathLink')}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={introStyles.introActions}>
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
            style={({ pressed }) => [
              introStyles.button,
              introStyles.introSecondaryButton,
              pressed && introStyles.buttonPressed,
            ]}
          >
            <Text style={introStyles.buttonText}>{t('intro.newGame')}</Text>
          </Pressable>

          <Pressable
            onPress={onOpenSettings}
            accessibilityRole="button"
            accessibilityLabel={t('settings.title')}
            style={({ pressed }) => [
              introStyles.introSettingsButton,
              introStyles.introSecondaryButton,
              pressed && introStyles.buttonPressed,
            ]}
          >
            <Text style={introStyles.introSettingsButtonIcon}>⚙</Text>
            <Text style={introStyles.introSettingsButtonText}>{t('settings.title')}</Text>
          </Pressable>
        </View>
      </View>

      <StatusBar style="light" />
    </SafeAreaView>
  );
}
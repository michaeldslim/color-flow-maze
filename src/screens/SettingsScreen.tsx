import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import HowToPlayAccordion from '../components/HowToPlayAccordion';
import LangToggle from '../components/LangToggle';
import { APP_VERSION } from '../constants';
import IntroStackLayout from './IntroStackLayout';
import { introStyles } from '../theme';
import type { TGameMode } from '../settings';

type Props = {
  soundEnabled: boolean;
  onToggleSound: () => void;
  moveLimitEnabled: boolean;
  onToggleMoveLimit: () => void;
  showMoveLimitToggle: boolean;
  gameMode: TGameMode;
  onSelectGameMode: (mode: TGameMode) => void;
  pathLinkWatchDemoEnabled: boolean;
  onTogglePathLinkWatchDemo: () => void;
  roundNumber: number;
  onBack: () => void;
};

export default function SettingsScreen({
  soundEnabled,
  onToggleSound,
  moveLimitEnabled,
  onToggleMoveLimit,
  showMoveLimitToggle,
  gameMode,
  onSelectGameMode,
  pathLinkWatchDemoEnabled,
  onTogglePathLinkWatchDemo,
  roundNumber,
  onBack,
}: Props) {
  const { t } = useTranslation();

  return (
    <IntroStackLayout
      title={t('settings.title')}
      onBack={onBack}
      footer={
        <Text style={[introStyles.introVersion, { marginTop: 16 }]} accessibilityLabel={`Version ${APP_VERSION}`}>
          v{APP_VERSION}
        </Text>
      }
    >
      <Text style={introStyles.introSettingsSection}>{t('settings.sectionPreferences')}</Text>
      <View style={introStyles.settingsCard}>
        <View style={[introStyles.settingsRow, introStyles.settingsRowColumn]}>
          <Text style={introStyles.settingsLabel}>{t('settings.languageLabel')}</Text>
          <LangToggle horizontal large />
        </View>
      </View>

      <Text style={introStyles.introSettingsSection}>{t('settings.sectionGame')}</Text>
      <View style={introStyles.settingsCard}>
        <View style={introStyles.settingsRow}>
          <Text style={introStyles.settingsLabel}>{t('settings.gameModeLabel')}</Text>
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
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.9}
                style={[introStyles.gameModeOptionText, gameMode === 'maze' && introStyles.gameModeOptionTextOn]}
              >
                {t('settings.gameModeMaze')}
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
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.9}
                style={[introStyles.gameModeOptionText, gameMode === 'pathLink' && introStyles.gameModeOptionTextOn]}
              >
                {t('settings.gameModePathLink')}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={introStyles.settingsCard}>
        <View style={introStyles.settingsRow}>
          <Text style={introStyles.settingsLabel}>{t('settings.soundLabel')}</Text>
          <Pressable
            onPress={onToggleSound}
            accessibilityRole="switch"
            accessibilityState={{ checked: soundEnabled }}
            accessibilityLabel={`${t('settings.soundLabel')}, ${soundEnabled ? t('settings.soundOn') : t('settings.soundOff')}`}
            style={({ pressed }) => [
              introStyles.settingsToggle,
              soundEnabled ? introStyles.settingsToggleOn : introStyles.settingsToggleOff,
              pressed && introStyles.buttonPressed,
            ]}
          >
            <Text style={[introStyles.settingsToggleText, soundEnabled && introStyles.settingsToggleTextOn]}>
              {soundEnabled ? t('settings.soundOn') : t('settings.soundOff')}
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
                style={[introStyles.settingsToggleText, pathLinkWatchDemoEnabled && introStyles.settingsToggleTextOn]}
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
            <Text style={introStyles.settingsLabel}>{t('settings.moveLimitLabel')}</Text>
            <Pressable
              onPress={onToggleMoveLimit}
              accessibilityRole="switch"
              accessibilityState={{ checked: moveLimitEnabled }}
              accessibilityLabel={`${t('settings.moveLimitLabel')}, ${moveLimitEnabled ? t('settings.moveLimitOn') : t('settings.moveLimitOff')}`}
              style={({ pressed }) => [
                introStyles.settingsToggle,
                moveLimitEnabled ? introStyles.settingsToggleOn : introStyles.settingsToggleOff,
                pressed && introStyles.buttonPressed,
              ]}
            >
              <Text style={[introStyles.settingsToggleText, moveLimitEnabled && introStyles.settingsToggleTextOn]}>
                {moveLimitEnabled ? t('settings.moveLimitOn') : t('settings.moveLimitOff')}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <Text style={introStyles.introSettingsSection}>{t('settings.sectionHelp')}</Text>
      <HowToPlayAccordion gameMode={gameMode} roundNumber={roundNumber} />
    </IntroStackLayout>
  );
}
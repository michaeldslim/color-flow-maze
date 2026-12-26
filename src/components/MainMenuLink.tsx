import React from 'react';
import { Pressable, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { gameStyles } from '../theme';

type Props = {
  onPress: () => void;
};

export default function MainMenuLink({ onPress }: Props) {
  const { t } = useTranslation();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('game.mainMenu')}
      style={({ pressed }) => [gameStyles.mainMenuButton, pressed && gameStyles.buttonPressed]}
    >
      <Text style={gameStyles.mainMenuButtonText}>{t('game.mainMenu')}</Text>
    </Pressable>
  );
}
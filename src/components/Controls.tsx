import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import MainMenuLink from './MainMenuLink';
import { gameStyles } from '../theme';

type Props = {
  undo: () => void;
  undoDisabled: boolean;
  undoCountRemaining: number;
  showUndo: boolean;
  handleResetPress: () => void;
  handleResetLongPress: () => void;
  showResetHintInline: boolean;
  onNextLevel: () => void;
  nextDisabled: boolean;
  nextLabel: string;
  nextHighlighted?: boolean;
  onOpenMainMenu?: () => void;
};

const Controls: React.FC<Props> = ({
  undo,
  undoDisabled,
  undoCountRemaining,
  showUndo,
  handleResetPress,
  handleResetLongPress,
  showResetHintInline,
  onNextLevel,
  nextDisabled,
  nextLabel,
  nextHighlighted = false,
  onOpenMainMenu,
}) => {
  const { t } = useTranslation();

  return (
    <>
    <View style={gameStyles.controlsToolbar}>
      {showUndo ? (
        <Pressable
          onPress={undo}
          disabled={undoDisabled}
          accessibilityRole="button"
          accessibilityLabel={t('controls.undoA11y', { count: undoCountRemaining })}
          style={({ pressed }) => [
            gameStyles.toolbarButton,
            undoDisabled && gameStyles.buttonDisabled,
            pressed && !undoDisabled && gameStyles.buttonPressed,
          ]}
        >
          <Text style={gameStyles.toolbarButtonText} numberOfLines={1}>
            {t('controls.undo', { count: undoCountRemaining })}
          </Text>
        </Pressable>
      ) : null}

      <View style={gameStyles.toolbarResetWrap}>
        {showResetHintInline ? (
          <View style={gameStyles.resetHintBubble}>
            <Text style={gameStyles.resetHintText}>{t('controls.resetHint')}</Text>
          </View>
        ) : null}
        <Pressable
          onPress={handleResetPress}
          onLongPress={handleResetLongPress}
          delayLongPress={500}
          accessibilityRole="button"
          accessibilityLabel={t('controls.resetA11y')}
          style={({ pressed }) => [
            gameStyles.toolbarButton,
            gameStyles.toolbarButtonFill,
            pressed && gameStyles.buttonPressed,
          ]}
        >
          <Text style={gameStyles.toolbarButtonText}>{t('controls.reset')}</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={onNextLevel}
        disabled={nextDisabled}
        accessibilityRole="button"
        accessibilityLabel={nextLabel}
        style={({ pressed }) => [
          gameStyles.toolbarButton,
          nextHighlighted && gameStyles.buttonPrimary,
          nextDisabled && gameStyles.buttonDisabled,
          pressed && !nextDisabled && gameStyles.buttonPressed,
        ]}
      >
        <Text
          style={[gameStyles.toolbarButtonText, nextHighlighted && gameStyles.buttonPrimaryText]}
          numberOfLines={1}
        >
          {nextLabel}
        </Text>
      </Pressable>
    </View>
    {onOpenMainMenu ? <MainMenuLink onPress={onOpenMainMenu} /> : null}
    </>
  );
};

export default Controls;
import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { gameStyles } from '../theme';

type Props = {
  visible: boolean;
  maxLevel: number;
  onPlayAgain: () => void;
  onBackToIntro: () => void;
};

const PathLinkCompleteModal: React.FC<Props> = ({
  visible,
  maxLevel,
  onPlayAgain,
  onBackToIntro,
}) => {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onBackToIntro}>
      <View style={gameStyles.modalOverlay}>
        <View style={gameStyles.modalCard} accessibilityViewIsModal>
          <Text style={gameStyles.modalTitle}>{t('pathLink.complete.title')}</Text>
          <Text style={gameStyles.modalSubtitle}>
            {t('pathLink.complete.subtitle', { max: maxLevel })}
          </Text>

          <View style={gameStyles.modalStatsRow}>
            <Text style={gameStyles.modalStat}>
              {t('pathLink.complete.levelsCleared', { count: maxLevel })}
            </Text>
          </View>

          <Pressable
            onPress={onPlayAgain}
            accessibilityRole="button"
            accessibilityLabel={t('pathLink.complete.playAgain')}
            style={({ pressed }) => [gameStyles.modalPrimaryButton, pressed && gameStyles.buttonPressed]}
          >
            <Text style={gameStyles.modalPrimaryButtonText}>{t('pathLink.complete.playAgain')}</Text>
          </Pressable>

          <Pressable
            onPress={onBackToIntro}
            accessibilityRole="button"
            accessibilityLabel={t('pathLink.complete.mainMenu')}
            style={({ pressed }) => [gameStyles.modalTertiaryButton, pressed && gameStyles.buttonPressed]}
          >
            <Text style={gameStyles.modalTertiaryButtonText}>{t('pathLink.complete.mainMenu')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

export default PathLinkCompleteModal;
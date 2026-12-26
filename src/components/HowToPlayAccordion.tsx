import React, { useState } from 'react';
import { LayoutAnimation, Platform, Pressable, Text, UIManager, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getInstructionItems, getLegendForRound } from '../gameInstructions';
import { introStyles } from '../theme';
import type { TGameMode } from '../settings';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type AccordionPanelProps = {
  title: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  isLast?: boolean;
};

function AccordionPanel({ title, expanded, onToggle, children, isLast }: AccordionPanelProps) {
  const { t } = useTranslation();

  const handleToggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onToggle();
  };

  return (
    <View style={!isLast ? introStyles.accordionPanelBorder : undefined}>
      <Pressable
        onPress={handleToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${title}, ${expanded ? t('settings.accordionCollapse') : t('settings.accordionExpand')}`}
        style={({ pressed }) => [introStyles.accordionHeader, pressed && introStyles.buttonPressed]}
      >
        <Text style={introStyles.accordionTitle}>{title}</Text>
        <Text style={introStyles.accordionChevron}>{expanded ? '▾' : '▸'}</Text>
      </Pressable>
      {expanded ? <View style={introStyles.accordionBody}>{children}</View> : null}
    </View>
  );
}

type Props = {
  gameMode: TGameMode;
  roundNumber: number;
};

export default function HowToPlayAccordion({ gameMode, roundNumber }: Props) {
  const { t } = useTranslation();
  const [rulesOpen, setRulesOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);

  const instructionItems =
    gameMode === 'pathLink'
      ? (() => {
          const items = t('pathLink.instructions', { returnObjects: true });
          return Array.isArray(items) ? (items as string[]) : [];
        })()
      : getInstructionItems(roundNumber);

  const legendItems = gameMode === 'maze' ? getLegendForRound(roundNumber) : null;

  const toggleRules = () => {
    setRulesOpen((v) => !v);
  };

  const toggleLegend = () => {
    setLegendOpen((v) => !v);
  };

  return (
    <View style={introStyles.settingsCard}>
      <AccordionPanel title={t('settings.howToPlay')} expanded={rulesOpen} onToggle={toggleRules} isLast={!legendItems}>
        {instructionItems.map((item, index) => (
          <Text key={index} style={introStyles.introText}>
            {item}
          </Text>
        ))}
      </AccordionPanel>

      {legendItems && legendItems.length > 0 ? (
        <AccordionPanel title={t('settings.legendTitle')} expanded={legendOpen} onToggle={toggleLegend} isLast>
          <View style={introStyles.legendGrid}>
            {legendItems.map((item, index) => (
              <View key={index} style={introStyles.legendRow}>
                <View style={[introStyles.legendSwatch, { backgroundColor: item.color }]} />
                <Text style={introStyles.legendLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
        </AccordionPanel>
      ) : null}
    </View>
  );
}
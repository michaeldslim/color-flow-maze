import React from 'react';
import { Platform, Pressable, ScrollView, Text, View, StatusBar as RNStatusBar } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { introStyles } from '../theme';

type Props = {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
};

export default function IntroStackLayout({ title, onBack, children, footer }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) : 0);
  const SHIFT_UP = 15;
  const appliedTopPadding = Math.max(topPadding - SHIFT_UP, 0);

  return (
    <SafeAreaView style={[introStyles.safeArea, { paddingTop: appliedTopPadding }]}>
      <View style={introStyles.introStackHeader}>
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={t('settings.back')}
          style={({ pressed }) => [introStyles.introStackBack, pressed && introStyles.buttonPressed]}
        >
          <Text style={introStyles.introStackBackText}>{t('settings.back')}</Text>
        </Pressable>
        <Text style={introStyles.introStackTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={introStyles.introStackHeaderSpacer} />
      </View>

      <ScrollView
        style={introStyles.introBody}
        contentContainerStyle={[introStyles.introScrollContent, { paddingBottom: 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {children}
        {footer}
        <StatusBar style="light" />
      </ScrollView>
    </SafeAreaView>
  );
}
import React, { useCallback, useEffect, useState } from 'react';
import { Appearance, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from './src/store/AppContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './src/config/queryClient';
import { LaunchArtwork } from './src/components/LaunchArtwork';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { getOnboardingStatus } from './src/services/onboardingService';
import { startInbox } from './src/services/notificationInbox';
import { useAppTheme } from './src/theme';

type OnboardingGate = 'loading' | 'incomplete' | 'complete';

export default function App() {
  useEffect(startInbox, []);
  const [appReady, setAppReady] = useState(false);
  const [showLaunch, setShowLaunch] = useState(true);
  const [onboardingGate, setOnboardingGate] =
    useState<OnboardingGate>('loading');
  const markAppReady = useCallback(() => setAppReady(true), []);
  const finishLaunch = useCallback(() => setShowLaunch(false), []);
  const completeOnboarding = useCallback(() => {
    setOnboardingGate('complete');
  }, []);

  useEffect(() => {
    let active = true;
    getOnboardingStatus()
      .then(({ completed }) => {
        if (active) {
          setOnboardingGate(completed ? 'complete' : 'incomplete');
        }
      })
      .catch(() => {
        if (active) {
          setOnboardingGate('incomplete');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <SafeAreaProvider>
      <AppProvider
        launchComplete={!showLaunch && onboardingGate === 'complete'}
      >
        <AppContent
          appReady={appReady}
          showLaunch={showLaunch}
          onboardingGate={onboardingGate}
          onReady={markAppReady}
          onFinish={finishLaunch}
          onCompleteOnboarding={completeOnboarding}
        />
      </AppProvider>
    </SafeAreaProvider>
  );
}

function AppContent({
  appReady,
  showLaunch,
  onboardingGate,
  onReady,
  onFinish,
  onCompleteOnboarding,
}: {
  appReady: boolean;
  showLaunch: boolean;
  onboardingGate: OnboardingGate;
  onReady: () => void;
  onFinish: () => void;
  onCompleteOnboarding: () => void;
}) {
  const { mode, colors } = useAppTheme();
  useEffect(() => {
    Appearance.setColorScheme(mode);
  }, [mode]);
  return (
    <QueryClientProvider client={queryClient}>
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <StatusBar
          barStyle={
            showLaunch || mode === 'dark' ? 'light-content' : 'dark-content'
          }
        />
        {onboardingGate === 'complete' ? (
          <RootNavigator onReady={onReady} />
        ) : onboardingGate === 'incomplete' ? (
          <OnboardingScreen
            onReady={onReady}
            onComplete={onCompleteOnboarding}
          />
        ) : null}
        {showLaunch && (
          <LaunchArtwork appReady={appReady} onFinish={onFinish} />
        )}
      </View>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});

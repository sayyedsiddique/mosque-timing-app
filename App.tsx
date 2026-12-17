import React, { useCallback, useEffect, useState } from 'react';
import { Appearance, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from './src/store/AppContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './src/config/queryClient';
import { LaunchArtwork } from './src/components/LaunchArtwork';
import { startInbox } from './src/services/notificationInbox';
import { useAppTheme } from './src/theme';

export default function App() {
  useEffect(startInbox, []);
  const [appReady, setAppReady] = useState(false);
  const [showLaunch, setShowLaunch] = useState(true);
  const markAppReady = useCallback(() => setAppReady(true), []);
  const finishLaunch = useCallback(() => setShowLaunch(false), []);

  return (
    <SafeAreaProvider>
      <AppProvider launchComplete={!showLaunch}>
        <AppContent
          appReady={appReady}
          showLaunch={showLaunch}
          onReady={markAppReady}
          onFinish={finishLaunch}
        />
      </AppProvider>
    </SafeAreaProvider>
  );
}

function AppContent({
  appReady,
  showLaunch,
  onReady,
  onFinish,
}: {
  appReady: boolean;
  showLaunch: boolean;
  onReady: () => void;
  onFinish: () => void;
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
        <RootNavigator onReady={onReady} />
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

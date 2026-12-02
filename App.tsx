import React, { useCallback, useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from './src/store/AppContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './src/config/queryClient';
import { LaunchArtwork } from './src/components/LaunchArtwork';
import { COLORS } from './src/theme';

export default function App() {
  const [appReady, setAppReady] = useState(false);
  const [showLaunch, setShowLaunch] = useState(true);
  const markAppReady = useCallback(() => setAppReady(true), []);
  const finishLaunch = useCallback(() => setShowLaunch(false), []);

  return (
    <SafeAreaProvider>
      <AppProvider launchComplete={!showLaunch}>
        <StatusBar barStyle={showLaunch ? 'light-content' : 'dark-content'} />
        <QueryClientProvider client={queryClient}>
          <View style={styles.root}>
            <RootNavigator onReady={markAppReady} />
            {showLaunch && (
              <LaunchArtwork
                appReady={appReady}
                onFinish={finishLaunch}
              />
            )}
          </View>
        </QueryClientProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
});

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { RotateCw, WifiOff } from 'lucide-react-native';
import { useApp } from '../../store/AppContext';
import { STRINGS } from '../../i18n/translations';
import { RADIUS, useAppTheme, type Palette } from '../../theme';

const OFFLINE_ILLUSTRATION = require('../../assets/images/states/offline_wifi.png');

export type OfflineStateProps = {
  title?: string;
  description?: string;
  actionLabel?: string;
  onRetry?: () => void | Promise<unknown>;
  retrying?: boolean;
  variant?: 'full' | 'banner';
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function OfflineState({
  title,
  description,
  actionLabel,
  onRetry,
  retrying = false,
  variant = 'full',
  style,
  testID,
}: OfflineStateProps) {
  const { colors, mode } = useAppTheme();
  const { settings } = useApp();
  const t = (key: string) => STRINGS[settings.language]?.[key] ?? key;
  const s = React.useMemo(
    () => createStyles(colors, mode === 'dark'),
    [colors, mode],
  );

  const [localRetrying, setLocalRetrying] = useState(false);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const isBusy = retrying || localRetrying;

  const handleRetry = useCallback(async () => {
    if (!onRetry || isBusy || inFlightRef.current) return;
    inFlightRef.current = true;
    setLocalRetrying(true);
    try {
      await onRetry();
    } catch {
      // Caller handles retry failures cleanly.
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) {
        setLocalRetrying(false);
      }
    }
  }, [onRetry, isBusy]);

  if (variant === 'banner') {
    const bannerLabel = title ?? t('stateOfflineBanner');
    return (
      <View
        testID={testID}
        accessibilityRole="alert"
        accessibilityLabel={bannerLabel}
        style={[s.banner, style]}
      >
        <WifiOff size={15} color={colors.warning} strokeWidth={2} />
        <Text style={s.bannerText} numberOfLines={2}>
          {bannerLabel}
        </Text>
        {onRetry && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={actionLabel ?? t('stateOfflineAction')}
            accessibilityState={{ disabled: isBusy, busy: isBusy }}
            disabled={isBusy}
            hitSlop={8}
            onPress={handleRetry}
            style={({ pressed }) => [
              s.bannerAction,
              pressed && !isBusy && s.buttonPressed,
            ]}
          >
            {isBusy ? (
              <ActivityIndicator size="small" color={colors.warningText} />
            ) : (
              <Text style={s.bannerActionText}>
                {actionLabel ?? t('stateOfflineAction')}
              </Text>
            )}
          </Pressable>
        )}
      </View>
    );
  }

  const resolvedTitle = title ?? t('stateOfflineTitle');
  const resolvedDescription = description ?? t('stateOfflineDesc');
  const resolvedAction = actionLabel ?? t('stateOfflineAction');

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      accessibilityLabel={`${resolvedTitle}. ${resolvedDescription}`}
      style={[s.container, style]}
    >
      <View style={s.illustrationFrame}>
        <Image
          source={OFFLINE_ILLUSTRATION}
          style={s.illustrationImage}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      </View>
      <View style={s.accentRule} />
      <Text style={s.title}>{resolvedTitle}</Text>
      <Text style={s.description}>{resolvedDescription}</Text>
      {onRetry && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={resolvedAction}
          accessibilityState={{ disabled: isBusy, busy: isBusy }}
          disabled={isBusy}
          onPress={handleRetry}
          style={({ pressed }) => [
            s.button,
            isBusy && s.buttonDisabled,
            pressed && !isBusy && s.buttonPressed,
          ]}
        >
          {isBusy ? (
            <ActivityIndicator size="small" color={colors.onFilled} />
          ) : (
            <RotateCw size={17} color={colors.onFilled} strokeWidth={2.2} />
          )}
          <Text style={s.buttonText}>{resolvedAction}</Text>
        </Pressable>
      )}
    </View>
  );
}

const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: RADIUS.lg,
      paddingHorizontal: 24,
      paddingVertical: 28,
      marginVertical: 10,
    },
    illustrationFrame: {
      width: 164,
      height: 164,
      borderRadius: 28,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: dark ? colors.greenBorder : colors.border,
      backgroundColor: colors.background,
      marginBottom: 18,
      elevation: 4,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: dark ? 0.35 : 0.14,
      shadowRadius: 12,
    },
    illustrationImage: {
      width: '100%',
      height: '100%',
    },
    accentRule: {
      width: 36,
      height: 2,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.warning,
      opacity: dark ? 0.75 : 0.55,
      marginBottom: 14,
    },
    title: {
      fontSize: 19,
      fontWeight: '800',
      color: colors.text,
      textAlign: 'center',
      letterSpacing: 0.1,
    },
    description: {
      fontSize: 13.5,
      lineHeight: 20,
      color: colors.muted,
      textAlign: 'center',
      marginTop: 8,
      maxWidth: 300,
    },
    button: {
      marginTop: 20,
      minHeight: 48,
      minWidth: 156,
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: RADIUS.md,
      backgroundColor: colors.filled,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    buttonDisabled: {
      opacity: 0.65,
    },
    buttonPressed: {
      opacity: 0.85,
    },
    buttonText: {
      color: colors.onFilled,
      fontSize: 14.5,
      fontWeight: '700',
      textAlign: 'center',
    },
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: RADIUS.md,
      backgroundColor: colors.softWarning,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      marginBottom: 10,
    },
    bannerText: {
      flex: 1,
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.warningText,
    },
    bannerAction: {
      minHeight: 32,
      paddingHorizontal: 10,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bannerActionText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.warningText,
    },
  });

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
import { RotateCw } from 'lucide-react-native';
import { useApp } from '../../store/AppContext';
import { STRINGS } from '../../i18n/translations';
import { RADIUS, useAppTheme, type Palette } from '../../theme';

const ERROR_ILLUSTRATION = require('../../assets/images/states/error_warning.png');

export type ErrorStateProps = {
  title?: string;
  description?: string;
  actionLabel?: string;
  onRetry?: () => void | Promise<unknown>;
  retrying?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function ErrorState({
  title,
  description,
  actionLabel,
  onRetry,
  retrying = false,
  style,
  testID,
}: ErrorStateProps) {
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
      // Errors are handled by the caller's query/state layer without exposing raw traces.
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) {
        setLocalRetrying(false);
      }
    }
  }, [onRetry, isBusy]);

  const resolvedTitle = title ?? t('stateErrorTitle');
  const resolvedDescription = description ?? t('stateErrorDesc');
  const resolvedAction = actionLabel ?? t('stateErrorAction');

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      accessibilityLabel={`${resolvedTitle}. ${resolvedDescription}`}
      style={[s.container, style]}
    >
      <View style={s.illustrationHalo}>
        <View style={s.illustrationFrame}>
          <Image
            source={ERROR_ILLUSTRATION}
            style={s.illustrationImage}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
        </View>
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
    illustrationHalo: {
      padding: 8,
      borderRadius: 36,
      backgroundColor: dark ? colors.softWarning : colors.subtle,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      marginBottom: 16,
    },
    illustrationFrame: {
      width: 152,
      height: 152,
      borderRadius: 28,
      overflow: 'hidden',
      backgroundColor: colors.background,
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
      opacity: dark ? 0.85 : 0.65,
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
      minWidth: 168,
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
  });

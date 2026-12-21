import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertCircle, MapPinOff, RefreshCw, WifiOff } from 'lucide-react-native';
import { useAppTheme, type Palette } from '../../theme';

export type PrayerTimingErrorProps = {
  message: string;
  variant: 'error' | 'offline' | 'location';
  retryLabel: string;
  onRetry?: () => void;
  testID?: string;
};

export const PrayerTimingError = React.memo(
  ({
    message,
    variant,
    retryLabel,
    onRetry,
    testID,
  }: PrayerTimingErrorProps) => {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const s = React.useMemo(() => createStyles(colors, dark), [colors, dark]);

  const Icon =
    variant === 'offline'
      ? WifiOff
      : variant === 'location'
      ? MapPinOff
      : AlertCircle;

  const iconTint =
    variant === 'error'
      ? colors.danger
      : dark
      ? colors.warning
      : '#8F620E';

  return (
    <View testID={testID ?? 'prayer-timing-error'} style={s.card}>
      <View style={s.content}>
        <View style={s.iconWrap}>
          <Icon size={18} color={iconTint} strokeWidth={1.9} />
        </View>
        <Text numberOfLines={2} style={s.message}>
          {message}
        </Text>
      </View>
      {onRetry && variant !== 'location' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={retryLabel}
          onPress={onRetry}
          style={({ pressed }) => [s.retryButton, pressed && s.pressed]}
        >
          <RefreshCw
            size={13}
            color={dark ? colors.onFilled : '#FFFFFF'}
            strokeWidth={2.2}
          />
          <Text style={s.retryText}>{retryLabel}</Text>
        </Pressable>
      )}
    </View>
  );
});

const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: dark ? colors.warningBorder : colors.greenBorder,
      backgroundColor: colors.surface,
    },
    content: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    iconWrap: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: dark ? colors.softWarning : colors.softWarning,
    },
    message: {
      flex: 1,
      fontSize: 12.5,
      lineHeight: 17,
      fontWeight: '500',
      color: dark ? colors.text : '#1F2D27',
    },
    retryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: dark ? colors.filled : '#0A5E3E',
    },
    retryText: {
      fontSize: 12,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    pressed: {
      opacity: 0.8,
    },
  });

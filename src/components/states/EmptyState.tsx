import React from 'react';
import {
  Image,
  type ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Compass } from 'lucide-react-native';
import { useApp } from '../../store/AppContext';
import { STRINGS } from '../../i18n/translations';
import { RADIUS, useAppTheme, type Palette } from '../../theme';

const DEFAULT_ILLUSTRATION = require('../../assets/images/states/empty_mosque.png');

export type EmptyStateProps = {
  title?: string;
  description?: string;
  illustration?: ImageSourcePropType | React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function EmptyState({
  title,
  description,
  illustration,
  actionLabel,
  onAction,
  actionIcon,
  style,
  testID,
}: EmptyStateProps) {
  const { colors, mode } = useAppTheme();
  const { settings } = useApp();
  const t = (key: string) => STRINGS[settings.language]?.[key] ?? key;
  const s = React.useMemo(
    () => createStyles(colors, mode === 'dark'),
    [colors, mode],
  );

  const resolvedTitle = title ?? t('stateEmptyTitle');
  const resolvedDescription = description ?? t('stateEmptyDesc');
  const showAction = Boolean(onAction && actionLabel);

  const renderIllustration = () => {
    if (React.isValidElement(illustration)) {
      return illustration;
    }
    const source = (illustration as ImageSourcePropType) ?? DEFAULT_ILLUSTRATION;
    return (
      <View style={s.illustrationFrame}>
        <Image
          source={source}
          style={s.illustrationImage}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      </View>
    );
  };

  return (
    <View
      testID={testID}
      accessibilityRole="text"
      accessibilityLabel={`${resolvedTitle}. ${resolvedDescription}`}
      style={[s.container, style]}
    >
      {renderIllustration()}
      <View style={s.accentRule} />
      <Text style={s.title}>{resolvedTitle}</Text>
      <Text style={s.description}>{resolvedDescription}</Text>
      {showAction && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onAction}
          style={({ pressed }) => [s.button, pressed && s.buttonPressed]}
        >
          {actionIcon ?? (
            <Compass size={18} color={colors.onFilled} strokeWidth={2} />
          )}
          <Text style={s.buttonText}>{actionLabel}</Text>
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
      width: 168,
      height: 168,
      borderRadius: 28,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: dark ? colors.warningBorder : colors.greenBorder,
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
      paddingHorizontal: 22,
      paddingVertical: 12,
      borderRadius: RADIUS.md,
      backgroundColor: colors.filled,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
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

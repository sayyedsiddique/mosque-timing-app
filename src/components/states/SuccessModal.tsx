import React, { useCallback, useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import { useApp } from '../../store/AppContext';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { STRINGS } from '../../i18n/translations';
import { RADIUS, useAppTheme, type Palette } from '../../theme';

const SUCCESS_ILLUSTRATION = require('../../assets/images/states/success_badge.png');

export type SuccessModalProps = {
  visible: boolean;
  title?: string;
  description?: string;
  buttonLabel?: string;
  requiresReview?: boolean;
  onDone: () => void | Promise<unknown>;
  onClose?: () => void;
  testID?: string;
};

export function SuccessModal({
  visible,
  title,
  description,
  buttonLabel,
  requiresReview = false,
  onDone,
  onClose,
  testID,
}: SuccessModalProps) {
  const { colors, mode } = useAppTheme();
  const { settings } = useApp();
  const reduceMotion = useReduceMotion();
  const t = (key: string) => STRINGS[settings.language]?.[key] ?? key;
  const s = React.useMemo(
    () => createStyles(colors, mode === 'dark'),
    [colors, mode],
  );

  const scale = useRef(new Animated.Value(reduceMotion ? 1 : 0.9)).current;
  const opacity = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const doneLockRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      doneLockRef.current = false;
      scale.setValue(reduceMotion ? 1 : 0.9);
      opacity.setValue(reduceMotion ? 1 : 0);
      return;
    }

    if (reduceMotion) {
      scale.setValue(1);
      opacity.setValue(1);
      return;
    }

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 7,
        tension: 65,
        useNativeDriver: true,
      }),
    ]);
    anim.start();

    return () => {
      anim.stop();
    };
  }, [visible, reduceMotion, scale, opacity]);

  const handleDone = useCallback(() => {
    if (doneLockRef.current) return;
    doneLockRef.current = true;
    Promise.resolve(onDone()).catch(() => {});
  }, [onDone]);

  const handleRequestClose = useCallback(() => {
    if (doneLockRef.current) return;
    doneLockRef.current = true;
    if (onClose) {
      onClose();
    } else {
      Promise.resolve(onDone()).catch(() => {});
    }
  }, [onClose, onDone]);

  const resolvedTitle = title ?? t('stateSuccessTitle');
  const resolvedDescription =
    description ??
    t(requiresReview ? 'stateSuccessDescReview' : 'stateSuccessDesc');
  const resolvedButton = buttonLabel ?? t('stateSuccessAction');

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      statusBarTranslucent
      onRequestClose={handleRequestClose}
    >
      <SafeAreaView style={s.backdrop}>
        <Animated.View
          testID={testID}
          accessibilityViewIsModal
          accessibilityRole="alert"
          accessibilityLabel={`${resolvedTitle}. ${resolvedDescription}`}
          style={[s.card, { opacity, transform: [{ scale }] }]}
        >
          <View style={s.illustrationFrame}>
            <Image
              source={SUCCESS_ILLUSTRATION}
              style={s.illustrationImage}
              resizeMode="cover"
              accessibilityIgnoresInvertColors
            />
          </View>
          <View style={s.badge}>
            <Check size={14} color={colors.primary} strokeWidth={3} />
          </View>
          <Text style={s.title}>{resolvedTitle}</Text>
          <Text style={s.description}>{resolvedDescription}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={resolvedButton}
            onPress={handleDone}
            style={({ pressed }) => [s.button, pressed && s.buttonPressed]}
          >
            <Text style={s.buttonText}>{resolvedButton}</Text>
          </Pressable>
        </Animated.View>
      </SafeAreaView>
    </Modal>
  );
}

const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: dark ? 'rgba(0,0,0,0.72)' : 'rgba(15,28,23,0.48)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 22,
    },
    card: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderColor: dark ? colors.greenBorder : colors.border,
      borderWidth: 1,
      borderRadius: 26,
      paddingHorizontal: 24,
      paddingTop: 26,
      paddingBottom: 24,
      alignItems: 'center',
      elevation: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: dark ? 0.55 : 0.22,
      shadowRadius: 24,
    },
    illustrationFrame: {
      width: 176,
      height: 176,
      borderRadius: 30,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.warningBorder,
      backgroundColor: colors.background,
    },
    illustrationImage: {
      width: '100%',
      height: '100%',
    },
    badge: {
      width: 28,
      height: 28,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.softGreen,
      borderWidth: 1,
      borderColor: colors.greenBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: -14,
      marginBottom: 14,
    },
    title: {
      fontSize: 20,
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
    },
    button: {
      marginTop: 22,
      width: '100%',
      minHeight: 50,
      borderRadius: RADIUS.md,
      backgroundColor: colors.filled,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    buttonPressed: {
      opacity: 0.85,
    },
    buttonText: {
      color: colors.onFilled,
      fontSize: 15,
      fontWeight: '800',
      textAlign: 'center',
    },
  });

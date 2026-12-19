import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  ONBOARDING_SLIDES,
  type OnboardingSlideItem,
} from '../constants/onboardingData';
import {
  OnboardingButton,
  OnboardingSlide,
  PaginationDots,
} from '../components/onboarding';
import { useApp } from '../store/AppContext';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { STRINGS } from '../i18n/translations';
import { setOnboardingCompleted } from '../services/onboardingService';
import { useAppTheme, type Palette } from '../theme';

export type OnboardingScreenProps = {
  onComplete: () => void;
  onReady?: () => void;
};

const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 50 };

export function OnboardingScreen({
  onComplete,
  onReady,
}: OnboardingScreenProps) {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const { settings } = useApp();
  const reduceMotion = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const t = useCallback(
    (key: string) => STRINGS[settings.language]?.[key] ?? key,
    [settings.language],
  );
  const s = useMemo(() => createStyles(colors, dark), [colors, dark]);

  const listRef = useRef<FlatList<OnboardingSlideItem>>(null);
  const actionLockRef = useRef(false);
  const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const readyReportedRef = useRef(false);

  const [activeIndex, setActiveIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const lastIndex = ONBOARDING_SLIDES.length - 1;
  const isLastSlide = activeIndex === lastIndex;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (unlockTimerRef.current) {
        clearTimeout(unlockTimerRef.current);
        unlockTimerRef.current = null;
      }
    };
  }, []);

  const scrollToSlide = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(lastIndex, index));
      setActiveIndex(clamped);
      listRef.current?.scrollToIndex({
        index: clamped,
        animated: !reduceMotion,
      });
    },
    [lastIndex, reduceMotion],
  );

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (activeIndex > 0 && !saving) {
          scrollToSlide(activeIndex - 1);
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  }, [activeIndex, saving, scrollToSlide]);

  const finishOnboarding = useCallback(async () => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      await setOnboardingCompleted();
      if (mountedRef.current) {
        onComplete();
      }
    } catch {
      if (mountedRef.current) {
        setSaveError(t('onboardingSaveError'));
      }
    } finally {
      actionLockRef.current = false;
      if (mountedRef.current) {
        setSaving(false);
      }
    }
  }, [onComplete, t]);

  const handlePrimaryPress = useCallback(() => {
    if (actionLockRef.current || saving) return;
    if (isLastSlide) {
      finishOnboarding().catch(() => {});
      return;
    }
    actionLockRef.current = true;
    scrollToSlide(activeIndex + 1);
    if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
    unlockTimerRef.current = setTimeout(
      () => {
        actionLockRef.current = false;
        unlockTimerRef.current = null;
      },
      reduceMotion ? 0 : 280,
    );
  }, [activeIndex, finishOnboarding, isLastSlide, reduceMotion, saving, scrollToSlide]);

  const handleSkip = useCallback(() => {
    if (actionLockRef.current || saving) return;
    finishOnboarding().catch(() => {});
  }, [finishOnboarding, saving]);

  const handleMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0) return;
      const offsetX = event.nativeEvent.contentOffset.x;
      const index = Math.round(offsetX / width);
      const clamped = Math.max(0, Math.min(lastIndex, index));
      setActiveIndex(clamped);
    },
    [lastIndex, width],
  );

  const onViewableItemsChanged = useRef(
    ({
      viewableItems,
    }: {
      viewableItems: ReadonlyArray<{
        isViewable: boolean;
        index?: number | null;
      }>;
    }) => {
      const firstVisible = viewableItems.find(
        token => token.isViewable && typeof token.index === 'number',
      );
      if (firstVisible && typeof firstVisible.index === 'number') {
        setActiveIndex(firstVisible.index);
      }
    },
  ).current;

  const getItemLayout = useCallback(
    (_: ArrayLike<OnboardingSlideItem> | null | undefined, index: number) => ({
      length: width,
      offset: width * index,
      index,
    }),
    [width],
  );

  const handleLayout = useCallback(() => {
    if (!readyReportedRef.current) {
      readyReportedRef.current = true;
      onReady?.();
    }
  }, [onReady]);

  const progressLabel = t('onboardingSlideProgress')
    .replace('{current}', String(activeIndex + 1))
    .replace('{total}', String(ONBOARDING_SLIDES.length));

  const renderItem = useCallback(
    ({ item, index }: { item: OnboardingSlideItem; index: number }) => (
      <OnboardingSlide
        item={item}
        width={width}
        height={height}
        isActive={index === activeIndex}
        reduceMotion={reduceMotion}
        t={t}
      />
    ),
    [activeIndex, height, reduceMotion, t, width],
  );

  return (
    <View style={s.root} onLayout={handleLayout}>
      {dark && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="onboardingBg" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#020B08" />
                <Stop offset="0.45" stopColor="#010906" />
                <Stop offset="1" stopColor="#010504" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#onboardingBg)" />
          </Svg>
        </View>
      )}
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={s.safe}>
        <View style={s.header}>
          <Pressable
            testID="onboarding-skip"
            accessibilityRole="button"
            accessibilityLabel={t('onboardingSkip')}
            accessibilityState={{ disabled: saving }}
            disabled={saving}
            hitSlop={10}
            onPress={handleSkip}
            style={({ pressed }) => [
              s.skipBtn,
              pressed && !saving && s.skipPressed,
              saving && s.skipDisabled,
            ]}
          >
            <Text style={s.skipText}>{t('onboardingSkip')}</Text>
          </Pressable>
        </View>

        <View style={s.listContainer}>
          <FlatList
            ref={listRef}
            data={ONBOARDING_SLIDES}
            keyExtractor={item => item.id}
            renderItem={renderItem}
            horizontal
            pagingEnabled
            bounces={false}
            showsHorizontalScrollIndicator={false}
            getItemLayout={getItemLayout}
            onMomentumScrollEnd={handleMomentumScrollEnd}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={VIEWABILITY_CONFIG}
            scrollEventThrottle={16}
            extraData={`${activeIndex}-${settings.language}-${mode}`}
          />
        </View>

        <View style={s.footer}>
          {!!saveError && (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={s.errorText}
            >
              {saveError}
            </Text>
          )}
          <PaginationDots
            count={ONBOARDING_SLIDES.length}
            activeIndex={activeIndex}
            reduceMotion={reduceMotion}
            accessibilityLabel={progressLabel}
          />
          <View style={s.buttonWrap}>
            <OnboardingButton
              testID="onboarding-primary"
              label={t(isLastSlide ? 'onboardingGetStarted' : 'onboardingNext')}
              onPress={handlePrimaryPress}
              loading={saving}
              reduceMotion={reduceMotion}
            />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: dark ? '#010705' : colors.background,
    },
    safe: {
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      paddingHorizontal: 20,
      paddingTop: 6,
      paddingBottom: 4,
    },
    skipBtn: {
      minHeight: 44,
      minWidth: 48,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 8,
    },
    skipPressed: {
      opacity: 0.65,
    },
    skipDisabled: {
      opacity: 0.45,
    },
    skipText: {
      fontSize: 15.5,
      fontWeight: '600',
      color: colors.text,
      opacity: 0.9,
    },
    listContainer: {
      flex: 1,
    },
    footer: {
      paddingHorizontal: 24,
      paddingTop: 8,
      paddingBottom: 16,
      alignItems: 'center',
      gap: 14,
    },
    errorText: {
      color: colors.danger,
      fontSize: 13,
      lineHeight: 18,
      textAlign: 'center',
    },
    buttonWrap: {
      width: '100%',
      maxWidth: 400,
    },
  });

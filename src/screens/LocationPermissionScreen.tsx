import React from 'react';
import {
  ActivityIndicator,
  Alert,
  I18nManager,
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Navigation,
  type LucideIcon,
} from 'lucide-react-native';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useApp } from '../store/AppContext';

const heroImage = require('../assets/images/location-permission-hero.jpg');

type FeatureItem = {
  key: string;
  icon: LucideIcon;
  label: string;
};

const FEATURES: FeatureItem[] = [
  { key: 'nearby', icon: MapPin, label: 'Find Nearby Mosques' },
  { key: 'timings', icon: Clock3, label: 'Show Accurate Prayer Timings' },
  { key: 'travel', icon: Navigation, label: 'Help with Travel Detection' },
];

export type LocationPermissionScreenProps = {
  onBack?: () => void;
};

export function LocationPermissionScreen({
  onBack,
}: LocationPermissionScreenProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { gateState, locationError, allowLocation, openLocationSettings } =
    useApp();

  const pending = gateState === 'checking';
  const services = gateState === 'services';
  const retry = services || gateState === 'unavailable';
  const actionLabel = retry ? 'Try Again' : 'Allow Location Access';
  const showSettingsLink = services || gateState === 'permission';
  const BackIcon = I18nManager.isRTL ? ChevronRight : ChevronLeft;

  const heroHeight = Math.round(Math.min(width * 0.94, height * 0.43, 390));
  const topPad = Math.max(insets.top, 12);
  const bottomPad = Math.max(insets.bottom + 14, 24);

  const handleDismiss = () => {
    if (onBack) {
      onBack();
      return;
    }
    Alert.alert(
      'Location Needed',
      'Location access is required to find nearby mosques, show accurate Jamaat timings, and enable travel detection.',
      [
        { text: 'Open Settings', onPress: () => openLocationSettings() },
        { text: 'Allow Location', onPress: () => allowLocation() },
      ],
    );
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />

      {/* Ambient deep emerald background */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="locBgGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#030A08" />
              <Stop offset="0.35" stopColor="#04120C" />
              <Stop offset="0.72" stopColor="#030E09" />
              <Stop offset="1" stopColor="#020806" />
            </LinearGradient>
            <RadialGradient
              id="locBottomGlow"
              cx="50%"
              cy="88%"
              rx="65%"
              ry="32%"
            >
              <Stop offset="0" stopColor="#124B34" stopOpacity={0.28} />
              <Stop offset="1" stopColor="#020806" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#locBgGrad)" />
          <Rect width="100%" height="100%" fill="url(#locBottomGlow)" />
        </Svg>
      </View>

      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPad, paddingBottom: bottomPad },
        ]}
      >
        {/* Hero artwork seamlessly blended into background */}
        <View style={[styles.heroWrap, { height: heroHeight }]}>
          <Image
            source={heroImage}
            resizeMode="contain"
            style={styles.heroImage}
            accessibilityIgnoresInvertColors
          />
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="heroTopFade" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#030A08" stopOpacity={0.85} />
                  <Stop offset="0.14" stopColor="#030A08" stopOpacity={0} />
                  <Stop offset="0.80" stopColor="#030A08" stopOpacity={0} />
                  <Stop offset="1" stopColor="#030E09" stopOpacity={0.96} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#heroTopFade)" />
            </Svg>
          </View>
        </View>

        {/* Copy block */}
        <View style={styles.content}>
          <Text accessibilityRole="header" style={styles.title}>
            {retry ? 'Location Unavailable' : 'Allow Location Access'}
          </Text>
          <Text style={styles.subtitle}>
            We use your location to find nearby mosques and show accurate prayer
            timings.
          </Text>

          {pending ? (
            <View style={styles.pendingRow}>
              <ActivityIndicator size="small" color="#7EE49D" />
              <Text style={styles.pendingText}>Getting your location…</Text>
            </View>
          ) : null}

          {!!locationError && (
            <Text accessibilityRole="alert" style={styles.errorText}>
              {locationError}
            </Text>
          )}

          {/* Feature card */}
          <View style={styles.featureCard}>
            <View pointerEvents="none" style={styles.featureCardBg}>
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id="locCardGrad" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#123023" stopOpacity={0.92} />
                    <Stop offset="0.55" stopColor="#0B2219" stopOpacity={0.92} />
                    <Stop offset="1" stopColor="#071912" stopOpacity={0.95} />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#locCardGrad)" />
              </Svg>
            </View>
            {FEATURES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <React.Fragment key={item.key}>
                  {idx > 0 && <View style={styles.divider} />}
                  <View style={styles.featureRow}>
                    <View style={styles.iconBadge}>
                      <View pointerEvents="none" style={styles.iconBadgeBg}>
                        <Svg width="100%" height="100%">
                          <Defs>
                            <LinearGradient
                              id={`locIconGrad_${item.key}`}
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <Stop offset="0" stopColor="#2D6E48" />
                              <Stop offset="1" stopColor="#153E29" />
                            </LinearGradient>
                          </Defs>
                          <Rect
                            width="100%"
                            height="100%"
                            fill={`url(#locIconGrad_${item.key})`}
                          />
                        </Svg>
                      </View>
                      <Icon
                        size={18}
                        strokeWidth={2.2}
                        color="#D6F8BE"
                        fill={item.key === 'travel' ? '#D6F8BE' : 'none'}
                      />
                    </View>
                    <Text style={styles.featureLabel}>{item.label}</Text>
                  </View>
                </React.Fragment>
              );
            })}
          </View>

          {/* Primary CTA button */}
          <View style={styles.ctaWrap}>
            {!pending && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={actionLabel}
                onPress={allowLocation}
                style={({ pressed }) => [
                  styles.ctaButton,
                  pressed && styles.pressed,
                ]}
              >
                <View pointerEvents="none" style={styles.ctaBgClip}>
                  <Svg width="100%" height="100%">
                    <Defs>
                      <LinearGradient id="locCtaGrad" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor="#5BBF82" />
                        <Stop offset="0.45" stopColor="#328457" />
                        <Stop offset="1" stopColor="#1F6040" />
                      </LinearGradient>
                      <RadialGradient
                        id="locCtaHighlight"
                        cx="50%"
                        cy="0%"
                        rx="55%"
                        ry="65%"
                      >
                        <Stop
                          offset="0"
                          stopColor="#C7F7BA"
                          stopOpacity={0.34}
                        />
                        <Stop
                          offset="1"
                          stopColor="#328457"
                          stopOpacity={0}
                        />
                      </RadialGradient>
                    </Defs>
                    <Rect width="100%" height="100%" fill="url(#locCtaGrad)" />
                    <Rect
                      width="100%"
                      height="100%"
                      fill="url(#locCtaHighlight)"
                    />
                  </Svg>
                </View>
                <MapPin size={20} strokeWidth={2.2} color="#E6FBD8" />
                <Text style={styles.ctaText}>
                  {actionLabel}
                </Text>
              </Pressable>
            )}

            {!pending && showSettingsLink ? (
              <Pressable
                accessibilityRole="button"
                onPress={openLocationSettings}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryText}>
                  {services ? 'Open Location Settings' : 'Open Settings'}
                </Text>
              </Pressable>
            ) : !pending ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleDismiss}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryText}>Not Now</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </ScrollView>

      {/* Top-left back chevron overlay */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={handleDismiss}
        style={({ pressed }) => [
          styles.backButton,
          { top: topPad + 6 },
          pressed && styles.pressed,
        ]}
      >
        <BackIcon size={28} strokeWidth={2} color="#F2F7F4" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#030A08',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  backButton: {
    position: 'absolute',
    start: 14,
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  heroWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: '#030A08',
    marginTop: 6,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  content: {
    paddingHorizontal: 22,
    paddingBottom: 6,
    marginTop: -6,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#F5FAF7',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: '#CAD7D0',
    textAlign: 'center',
    marginTop: 10,
    marginHorizontal: 14,
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
  },
  pendingText: {
    fontSize: 13.5,
    color: '#BBD6C6',
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
    color: '#FFB4AC',
    textAlign: 'center',
    marginTop: 12,
    paddingHorizontal: 8,
  },
  featureCard: {
    marginTop: 22,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(116, 184, 144, 0.28)',
    overflow: 'hidden',
    position: 'relative',
    paddingHorizontal: 16,
  },
  featureCardBg: {
    ...StyleSheet.absoluteFill,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(176, 222, 196, 0.14)',
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(164, 232, 168, 0.28)',
  },
  iconBadgeBg: {
    ...StyleSheet.absoluteFill,
  },
  featureLabel: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '600',
    color: '#EEF6F1',
    letterSpacing: -0.1,
  },
  ctaWrap: {
    marginTop: 22,
    alignItems: 'center',
  },
  ctaButton: {
    width: '100%',
    height: 56,
    borderRadius: 999,
    overflow: 'hidden',
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(155, 235, 168, 0.34)',
    shadowColor: '#2EC47A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 6,
  },
  ctaBgClip: {
    ...StyleSheet.absoluteFill,
    borderRadius: 999,
    overflow: 'hidden',
  },
  ctaText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#F5FCF7',
    letterSpacing: 0.1,
  },
  secondaryBtn: {
    marginTop: 14,
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  secondaryText: {
    fontSize: 15.5,
    fontWeight: '500',
    color: '#CDD9D2',
  },
  pressed: {
    opacity: 0.82,
  },
});

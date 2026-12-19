import type { ImageSourcePropType } from 'react-native';

export type OnboardingSlideKey = 'nearby' | 'jamaat' | 'contribute';

export type OnboardingSlideItem = {
  id: OnboardingSlideKey;
  titleKey: string;
  subtitleKey?: string;
  descriptionKey: string;
  badgeStyle?: 'clock' | 'ornate';
  image: ImageSourcePropType;
  accessibilityImageKey: string;
};

export const ONBOARDING_SLIDES: OnboardingSlideItem[] = [
  {
    id: 'nearby',
    titleKey: 'onboardingNearbyTitle',
    descriptionKey: 'onboardingNearbyDesc',
    image: require('../assets/images/onboarding/nearby_mosque.png'),
    accessibilityImageKey: 'onboardingNearbyTitle',
  },
  {
    id: 'jamaat',
    titleKey: 'onboardingJamaatTitle',
    subtitleKey: 'onboardingJamaatBadge',
    descriptionKey: 'onboardingJamaatDesc',
    badgeStyle: 'clock',
    image: require('../assets/images/onboarding/jamaat_timing.png'),
    accessibilityImageKey: 'onboardingJamaatTitle',
  },
  {
    id: 'contribute',
    titleKey: 'onboardingContributeTitle',
    subtitleKey: 'onboardingContributeBadge',
    descriptionKey: 'onboardingContributeDesc',
    badgeStyle: 'ornate',
    image: require('../assets/images/onboarding/contribute_timing.png'),
    accessibilityImageKey: 'onboardingContributeTitle',
  },
];

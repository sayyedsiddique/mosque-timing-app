import AsyncStorage from '@react-native-async-storage/async-storage';

export const ONBOARDING_KEY = 'hasCompletedOnboarding';

export type OnboardingReadResult = {
  completed: boolean;
  error: boolean;
};

export async function getOnboardingStatus(): Promise<OnboardingReadResult> {
  try {
    const value = await AsyncStorage.getItem(ONBOARDING_KEY);
    return { completed: value === 'true', error: false };
  } catch (error) {
    console.warn('[Onboarding] Failed to read completion flag.', error);
    return { completed: false, error: true };
  }
}

export async function isOnboardingCompleted(): Promise<boolean> {
  const result = await getOnboardingStatus();
  return result.completed;
}

export async function setOnboardingCompleted(): Promise<void> {
  await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
}

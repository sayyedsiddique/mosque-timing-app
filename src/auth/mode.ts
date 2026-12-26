import Config from 'react-native-config';

// Release defaults to the existing device flow until the backend is deployed.
export const useMockAuth =
  __DEV__ && !['legacy', 'real'].includes(Config.AUTH_MODE ?? '');
export const accountsEnabled = useMockAuth || Config.AUTH_MODE === 'real';

// A real backend must never receive a simulated Google credential.
export const useDemoGoogle =
  useMockAuth && Config.GOOGLE_SIGN_IN_MODE === 'demo';

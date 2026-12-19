import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

let pendingPlaceId: string | null = null;
let appGateReady = false;

function tryFlush() {
  if (!pendingPlaceId || !appGateReady || !navigationRef.isReady()) return;
  const placeId = pendingPlaceId;
  pendingPlaceId = null;
  navigationRef.navigate('MosqueDetails', { placeId });
}

export function setNotificationNavigationReady(ready: boolean) {
  appGateReady = ready;
  if (ready) tryFlush();
}

export function flushPendingMosqueNavigation() {
  tryFlush();
}

export function navigateToMosque(placeId: string | null | undefined) {
  if (!placeId) return;
  pendingPlaceId = placeId;
  tryFlush();
}

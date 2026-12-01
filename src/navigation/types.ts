import type { Coordinates } from '../services/locationService';
import type { Mosque } from '../types';

export type RootStackParamList = {
  Tabs: undefined;
  MosqueDetails: { placeId: string } | { mosqueDetails: Mosque };
  MosqueNavigation: {
    destination: Pick<Mosque, 'name' | 'address' | 'latitude' | 'longitude'>;
    origin: Pick<Coordinates, 'latitude' | 'longitude'> | null;
  };
};

export type TabParamList = {
  Home: undefined;
  Favorites: undefined;
  Notifications: undefined;
  Profile: undefined;
};

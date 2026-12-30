import type { Coordinates } from '../services/locationService';
import type { SelectedLocation } from '../services/locationSearchService';
import type { Contribution } from '../services/contributionHistory';
import type { Mosque } from '../types';

export type RootStackParamList = {
  Tabs: undefined;
  Settings: undefined;
  ContactUs: undefined;
  Notifications: undefined;
  HistoryDetails: { contribution: Contribution };
  MosqueDetails: { placeId: string } | { mosqueDetails: Mosque };
  MosqueNavigation: {
    destination: Pick<Mosque, 'name' | 'address' | 'latitude' | 'longitude'>;
    origin: Pick<Coordinates, 'latitude' | 'longitude'> | null;
  };
  ConfirmLocation: {
    initialLocation: SelectedLocation;
  };
};

export type TabParamList = {
  Home: undefined;
  Favorites: undefined;
  History: undefined;
  Profile: undefined;
};

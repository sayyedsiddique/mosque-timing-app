import type { Coordinates } from './locationService';
import type { RamazanConfig, RamazanData } from '../types/ramazan';
import { mockRamazanConfig, mockRamazanData } from '../data/mockRamazan';

const disabled: RamazanConfig = {
  isEnabled: false,
  seasonId: '',
  startDate: '',
  endDate: '',
  totalDays: 30,
};

export function getRamazanConfig() {
  return __DEV__ ? mockRamazanConfig(Date.now()) : disabled;
}

export async function getRamazanData(
  config: RamazanConfig,
  coordinates?: Coordinates,
): Promise<RamazanData> {
  if (__DEV__ && config.isEnabled) return mockRamazanData(config, coordinates);
  return {
    source: 'verified',
    calendar: null,
    taraweeh: [],
    iftar: [],
    khatm: [],
    eid: [],
  };
}

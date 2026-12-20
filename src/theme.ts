import { createContext, useContext } from 'react';

export type ThemeMode = 'dark' | 'light';

export const PALETTES = {
  light: {
    primary: '#0B6340',
    primaryDark: '#07452C',
    background: '#FBF6EC',
    surface: '#FFFCF5',
    text: '#141916',
    muted: '#5E635E',
    border: '#EAE1CE',
    softGreen: '#E7F3EB',
    warning: '#9A680D',
    softWarning: '#F7EBD0',
    warningText: '#5C420E',
    warningBorder: '#DFC78B',
    danger: '#A33A32',
    greenBorder: '#D6C499',
    subtle: '#F6EFE0',
    inactive: '#DDD4BF',
    filled: '#0A5E3E',
    onFilled: '#FFFFFF',
    onFilledMuted: '#E0F3EA',
    tab: '#021C14',
    tabBorder: '#CEAE63',
    tabActive: '#05442C',
    tabActiveText: '#FFFFFF',
    tabInactiveText: '#ECF3EE',
  },
  dark: {
    primary: '#35F6BD',
    primaryDark: '#35F6BD',
    background: '#09090B',
    surface: '#151618',
    text: '#F7F7F8',
    muted: '#C4C7CA',
    border: '#2A2C2F',
    softGreen: '#10372A',
    warning: '#FFD34E',
    softWarning: '#382C12',
    warningText: '#FFE4A0',
    warningBorder: '#69501A',
    danger: '#FFA49C',
    greenBorder: '#17664D',
    subtle: '#1E2123',
    inactive: '#464E4B',
    filled: '#006548',
    onFilled: '#FFFFFF',
    onFilledMuted: '#E0F3EA',
    tab: '#091E17',
    tabBorder: '#125841',
    tabActive: '#006548',
    tabActiveText: '#FFFFFF',
    tabInactiveText: '#EDF4F0',
  },
};

export type Palette = (typeof PALETTES)[ThemeMode];
export const ThemeContext = createContext<ThemeMode>('dark');

export function useAppTheme() {
  const mode = useContext(ThemeContext);
  return { mode, colors: PALETTES[mode] };
}

export const RADIUS = { md: 14, lg: 20, pill: 999 };

import { createContext, useContext } from 'react';

export type ThemeMode = 'dark' | 'light';

export const PALETTES = {
  light: {
    primary: '#087F5B',
    primaryDark: '#075C45',
    background: '#F5F8F6',
    surface: '#FFFFFF',
    text: '#172B25',
    muted: '#718078',
    border: '#E5ECE8',
    softGreen: '#E7F4EE',
    warning: '#B7791F',
    softWarning: '#FFF4DB',
    warningText: '#80601D',
    warningBorder: '#EBD8A8',
    danger: '#A33A32',
    greenBorder: '#B7DDC9',
    subtle: '#F0F6F2',
    inactive: '#CBD5CF',
    filled: '#087F5B',
    onFilled: '#FFFFFF',
    onFilledMuted: '#E0F3EA',
    tab: '#FFFFFF',
    tabBorder: '#D4EADF',
    tabActive: '#E7F4EE',
    tabActiveText: '#075C45',
    tabInactiveText: '#50675E',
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

import { DarkTheme, type Theme } from 'expo-router';

/** Farben für Stellen ohne className (Navigation, Spinner, Platzhalter). Gleiche Werte wie tailwind.config.js. */
export const COLORS = {
  background: '#171717',
  foreground: '#e5e5e5',
  card: '#262626',
  primary: '#0bf59e',
  primaryForeground: '#091a11',
  mutedForeground: '#a3a3a3',
  border: '#404040',
  destructive: '#f75d59',
} as const;

/** Dunkles Navigationstheme (Kopfzeilen, Hintergrund der Screens) in den Web-Farben. */
export const NAVIGATION_THEME: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: COLORS.primary,
    background: COLORS.background,
    card: COLORS.background,
    text: COLORS.foreground,
    border: COLORS.border,
    notification: COLORS.destructive,
  },
};

/** @type {import('tailwindcss').Config} */

// Design-Tokens gespiegelt aus ../Webanwendung/src/app/globals.css (.dark): das Web läuft fest im
// dunklen Theme (<html class="dark">), die App ebenso. Web nutzt OKLCH; React Native parst kein oklch(),
// daher exakt nach sRGB umgerechnet. Gleiche Werte für JS-Stellen (Navigation, Spinner) in src/lib/theme.ts.
// Bei Änderungen im Web-Theme hier und in theme.ts nachziehen.

// --radius im Web: 1rem = 16px. In px angegeben, weil NativeWind rem mit 14px rechnet.
const RADIUS = 16;

module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // 'class' statt 'media': NativeWind wirft sonst auf Web beim Hydrieren
  // "Cannot manually set color scheme, as dark mode is type 'media'".
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: '#171717',
        foreground: '#e5e5e5',
        card: {
          DEFAULT: '#262626',
          foreground: '#e5e5e5',
        },
        primary: {
          DEFAULT: '#0bf59e',
          foreground: '#091a11',
        },
        secondary: {
          DEFAULT: '#262626',
          foreground: '#e5e5e5',
        },
        muted: {
          DEFAULT: '#1f1f1f',
          foreground: '#a3a3a3',
        },
        accent: {
          DEFAULT: '#0e9240',
          foreground: '#8afde6',
        },
        destructive: {
          DEFAULT: '#f75d59',
          foreground: '#fafafa',
        },
        border: '#404040',
        input: '#404040',
        ring: '#0bf59e',
        'priority-high': '#fc9e47',
      },
      borderRadius: {
        sm: `${RADIUS * 0.6}px`,
        md: `${RADIUS * 0.8}px`,
        lg: `${RADIUS}px`,
        xl: `${RADIUS * 1.4}px`,
        '2xl': `${RADIUS * 1.8}px`,
        '3xl': `${RADIUS * 2.2}px`,
      },
    },
  },
  plugins: [],
};

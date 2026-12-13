/** @type {import('tailwindcss').Config} */

// Design-Tokens gespiegelt aus ../Webanwendung/src/app/globals.css (:root, Light-Theme).
// Web nutzt OKLCH; React Native parst kein oklch(), daher exakt nach HSL umgerechnet.
// Visuelle Nähe zu Web, keine Identität: Schatten und Animationen sind plattform-spezifisch.
// Bei Änderungen im Web-Theme hier nachziehen.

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
        background: 'hsl(0, 0%, 98.7%)',
        foreground: 'hsl(0, 0%, 14.9%)',
        card: {
          DEFAULT: 'hsl(0, 0%, 98.7%)',
          foreground: 'hsl(0, 0%, 14.9%)',
        },
        primary: {
          DEFAULT: 'hsl(157.7, 92.1%, 50.2%)',
          foreground: 'hsl(146.9, 48.3%, 6.9%)',
        },
        secondary: {
          DEFAULT: 'hsl(340, 14.4%, 95.9%)',
          foreground: 'hsl(335, 13.8%, 34.1%)',
        },
        muted: {
          DEFAULT: 'hsl(330, 20%, 98%)',
          foreground: 'hsl(340, 8.9%, 46.1%)',
        },
        accent: {
          DEFAULT: 'hsl(168, 100%, 96.1%)',
          foreground: 'hsl(142.7, 82.4%, 31.4%)',
        },
        destructive: {
          DEFAULT: 'hsl(359.5, 72.2%, 50.5%)',
          foreground: 'hsl(180, 0%, 98%)',
        },
        border: 'hsl(340, 13%, 91%)',
        input: 'hsl(340, 13%, 91%)',
        ring: 'hsl(157.7, 92.1%, 50.2%)',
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

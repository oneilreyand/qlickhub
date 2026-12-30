import colors from 'tailwindcss/colors';

// ADR-061: blue is the only accent. Amber means "needs attention", rose means "problem", stone is
// neutral. The other Tailwind families point at one of those four, so no class can add a new hue.
const calmBlue = {
  50: '#F3F8FD',
  100: '#E8F1FA',
  200: '#C9DFF2',
  300: '#A9C8E6',
  400: '#8DB4DA',
  500: '#5B8FC4',
  600: '#3B6EA5',
  700: '#2B5A8A',
  800: '#1F4E79',
  900: '#193E61',
  950: '#17293B',
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#B1E743',
          foreground: '#141413',
          hover: '#9ed434',
          active: '#8cc026',
        },
        brand: {
          50: '#F7FEE7',
          100: '#ECFCCB',
          200: '#D9F99D',
          300: '#BEF264',
          400: '#A3E635',
          500: '#B1E743',
          600: '#9ed434',
          700: '#8cc026',
          800: '#4D7C0F',
          900: '#3F6212',
          950: '#1A2E05',
        },
        // Illustration characters only (atoms/Character.tsx)
        skin: { light: '#F2C6A8', deep: '#B97A56', hair: '#6F4B3A' },
        success: calmBlue[600],
        warning: '#F59E0B',
        neutral: '#64748B',
        sidebar: '#0B1C30',
        canvas: 'var(--color-canvas)',
        surface: 'var(--color-surface)',
        'surface-elevated': 'var(--color-surface-elevated)',
        'brand-tint': 'var(--color-brand-tint)',
        'brand-ink': 'var(--color-brand-ink)',
        foreground: 'var(--color-foreground)',
        'muted-foreground': 'var(--color-muted-foreground)',
        border: 'var(--color-border)',
        obsidian: {
          950: '#06090F',
          900: '#0B0F17',
          850: '#101522',
          800: '#161B26',
          700: '#222938',
          600: '#323B4E',
        },
        blue: calmBlue,
        emerald: calmBlue,
        green: calmBlue,
        lime: calmBlue,
        sky: calmBlue,
        indigo: calmBlue,
        cyan: colors.stone,
        teal: colors.stone,
        purple: colors.stone,
        violet: colors.stone,
        orange: colors.amber,
        yellow: colors.amber,
        red: colors.rose,
        amber: {
          500: '#F59E0B',
        },
        rose: {
          500: '#F43F5E',
        },
        slate: { ...colors.stone, 850: colors.stone[800] },
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '24px',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

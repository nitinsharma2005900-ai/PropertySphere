import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#064E3B',
          50: '#ECFDF5',
          800: '#065F46',
          900: '#064E3B',
          950: '#022C22',
        },
        emerald: {
          DEFAULT: '#059669',
          500: '#10B981',
          600: '#059669',
        },
        ivory: {
          DEFAULT: '#FAF7F0',
          100: '#F5EFE2',
          200: '#EBE1CD',
        },
        gold: {
          DEFAULT: '#C5A059',
          light: '#DFC48B',
          dark: '#A07E3B',
        },
        charcoal: {
          DEFAULT: '#18181B',
          800: '#27272A',
          900: '#18181B',
        },
      },
      fontFamily: {
        serif: ['Georgia', 'Cambria', 'Times New Roman', 'serif'],
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;

import type { Config } from 'tailwindcss';

const withAlpha = (variable: string) => `rgb(var(${variable}) / <alpha-value>)`;

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: withAlpha('--color-ink'),
          soft: withAlpha('--color-ink-soft'),
        },
        paper: withAlpha('--color-paper'),
        cream: withAlpha('--color-cream'),
        card: withAlpha('--color-card'),
        input: withAlpha('--color-input'),
        nav: withAlpha('--color-nav'),
        line: withAlpha('--color-line'),
        plum: {
          DEFAULT: '#6E224F',
          deep: '#3A0F2C',
          mist: withAlpha('--color-plum-mist'),
        },
        pine: {
          DEFAULT: '#000000',
          deep: '#000000',
          mid: '#333333',
          mist: withAlpha('--color-plum-mist'),
        },
        accent: {
          DEFAULT: '#000000',
          deep: '#111111',
          mist: withAlpha('--color-plum-mist'),
        },
        clay: {
          DEFAULT: '#6E224F',
          deep: '#3A0F2C',
          mist: withAlpha('--color-plum-mist'),
        },
        muted: withAlpha('--color-muted'),
        button: {
          DEFAULT: '#6E224F',
          hover: '#4A1438',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 18px 50px rgba(0, 0, 0, 0.08)',
      },
    },
  },
  plugins: [],
};

export default config;

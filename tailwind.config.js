import forms from '@tailwindcss/forms';
import containerQueries from '@tailwindcss/container-queries';

export default {
  content: ['./index.html', './src/**/*.js'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'air-bg': '#F8F9FA',
        'air-surface': '#FFFFFF',
        'air-recessed': '#ECEEF2',
        'air-border': '#E1E3E8',
        'air-ink': '#1F2024',
        'air-muted': '#5F6368',
        'air-accent': '#4F46E5',
        'dark-air-bg': '#131417',
        'dark-air-surface': '#1C1E24',
        'dark-air-recessed': '#24272F',
        'dark-air-border': '#2E323D',
        'dark-air-ink': '#F3F4F6',
        'dark-air-muted': '#9CA3AF',
        'dark-air-accent': '#818CF8'
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace']
      }
    }
  },
  plugins: [forms, containerQueries]
};

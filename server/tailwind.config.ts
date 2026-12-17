const { activeConfig } = require('./public/icon.svg');
import type { Config } from 'tailwindcss'

/** Local design tokens (previously imported from simple-shared). */
const sharedTheme = {
  extend: {
    colors: {
      surface: {
        page: '#F9FAFB',
        subtle: '#F3F4F6',
      },
      text: {
        primary: '#111827',
        secondary: '#374151',
        tertiary: '#9CA3AF',
        placeholder: '#D1D5DB',
      },
      accent: {
        DEFAULT: '#6366F1',
        hover: '#4F46E5',
        light: '#EEF2FF',
      },
      border: '#E5E7EB',
      status: {
        blocked: '#DC2626',
      },
    },
    fontFamily: {
      sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
    },
    fontSize: {
      heading: ['1.75rem', { lineHeight: '2.25rem', fontWeight: '700' }],
      subtitle: ['1rem', { lineHeight: '1.5rem', fontWeight: '600' }],
      body: ['0.875rem', { lineHeight: '1.25rem' }],
      label: ['0.8125rem', { lineHeight: '1.125rem' }],
      caption: ['0.75rem', { lineHeight: '1rem' }],
    },
    boxShadow: {
      subtle: '0 1px 2px rgba(0, 0, 0, 0.04)',
      medium: '0 4px 12px rgba(0, 0, 0, 0.08)',
      elevated: '0 8px 24px rgba(0, 0, 0, 0.12)',
    },
    borderRadius: {
      sm: '6px',
      md: '8px',
      lg: '12px',
    },
    transitionDuration: {
      micro: '100ms',
      standard: '150ms',
    },
    keyframes: {
      'slide-in': {
        from: { transform: 'translateX(100%)' },
        to: { transform: 'translateX(0)' },
      },
      'fade-in': {
        from: { opacity: '0', transform: 'translateY(4px)' },
        to: { opacity: '1', transform: 'translateY(0)' },
      },
    },
    animation: {
      'slide-in': 'slide-in 200ms ease-out',
      'fade-in': 'fade-in 150ms ease-out',
    },
  },
}

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: sharedTheme,
  plugins: [],
  customEngine: activeConfig
} satisfies Config

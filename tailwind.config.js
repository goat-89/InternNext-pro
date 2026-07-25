export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Midnight plum primary.
        brand: {
          50: '#f5f3ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
          700: '#6d28d9',
          800: '#5b21b6',
          900: '#4c1d95',
          950: '#2e1065',
        },
        // Warm amber accent.
        accent: {
          50: '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
          800: '#92400e',
          900: '#78350f',
        },
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'sans-serif',
        ],
      },
      boxShadow: {
        soft: '0 20px 50px -24px rgb(76 29 149 / 0.35)',
        card: '0 1px 2px rgb(15 23 42 / 0.04), 0 18px 40px -22px rgb(76 29 149 / 0.22)',
        glow: '0 12px 30px -10px rgb(124 58 237 / 0.5)',
        'glow-amber':
          '0 12px 30px -10px rgb(245 158 11 / 0.5)',
      },
      backgroundImage: {
        'brand-gradient':
          'linear-gradient(135deg, #7c3aed 0%, #6d28d9 45%, #5b21b6 100%)',
        'brand-radial':
          'radial-gradient(60% 60% at 50% 0%, rgb(124 58 237 / 0.10) 0%, transparent 100%)',
        'accent-gradient':
          'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
      },
      keyframes: {
        'fade-up': {
          '0%': {
            opacity: '0',
            transform: 'translateY(8px)',
          },
          '100%': {
            opacity: '1',
            transform: 'translateY(0)',
          },
        },
      },
      animation: {
        'fade-up':
          'fade-up 0.4s ease-out both',
      },
    },
  },
  plugins: [],
}

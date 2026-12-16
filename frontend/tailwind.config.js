/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        nest: {
          bg: '#EEF4F8',
          card: '#FFFFFF',
          primary: '#087F75',
          'primary-hover': '#06675F',
          secondary: '#526783',
          ink: '#172B4D',
          muted: '#64748B',
          border: '#E2E8F0',
          positive: '#159B78',
          negative: '#E88775',
          'active-nav': '#DDF4EE',
        },
      },
      boxShadow: {
        glass: '0 8px 24px -6px rgba(23, 43, 77, 0.06), 0 2px 6px -1px rgba(23, 43, 77, 0.04)',
        'glass-sm': '0 4px 14px -4px rgba(23, 43, 77, 0.05)',
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  future: { hoverOnlyWhenSupported: true },
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        accent: {
          DEFAULT: '#3b82f6',
          hover: '#2563eb',
          glow: '#60a5fa',
        },
        surface: {
          DEFAULT: '#ffffff',
          muted: '#f8fafc',
        },
        commission: {
          DEFAULT: '#047857',
          bg: '#ecfdf5',
          border: '#a7f3d0',
        },
        alert: {
          DEFAULT: '#9a3412',
          bg: '#fff7ed',
          border: '#fed7aa',
        },
      },
      borderRadius: {
        card: '20px',
      },
      boxShadow: {
        glass: '0 4px 20px rgba(0, 0, 0, 0.05)',
        'glass-hover': '0 8px 32px rgba(0, 0, 0, 0.08)',
        'accent-glow': '0 0 20px rgba(59, 130, 246, 0.25)',
      },
      backdropSaturate: {
        150: '1.5',
      },
    },
  },
  plugins: [],
};

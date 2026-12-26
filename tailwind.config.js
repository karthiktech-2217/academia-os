/** @type {import('tailwindcss').Config} */
const pine = { 50: '#eef3ff', 100: '#dfe8ff', 200: '#c3d3fe', 300: '#9bb3fc', 400: '#6f8cf7', 500: '#4a68ee', 600: '#3550db', 700: '#2c41b4', 800: '#28398f', 900: '#1c2657', 950: '#111736' };
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: { violet: pine, indigo: pine, blue: pine },
      fontFamily: { sans: ['"Inter"', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};

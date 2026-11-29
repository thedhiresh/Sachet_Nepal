/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: '#153b5c',
        safe: '#26855b',
        alert: '#c27b16',
        danger: '#c64242',
      },
    },
  },
  plugins: [],
}

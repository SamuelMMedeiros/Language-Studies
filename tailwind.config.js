/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#080B12',
        surface: '#0F1420',
        surfaceHover: '#161D2E',
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        olive: {
          50: '#f4f6f1',
          100: '#e8ebe3',
          200: '#d1d7c7',
          300: '#b9c3ab',
          400: '#a2af8f',
          500: '#8b9b73',
          600: '#556B2F', // Main olive color
          700: '#4d5f2a',
          800: '#3e4c22',
          900: '#2f3919',
        },
      },
      animation: {
        'shine': 'shine 1.5s infinite',
      },
      keyframes: {
        shine: {
          '0%': { backgroundPosition: '200% center' },
          '100%': { backgroundPosition: '-200% center' },
        },
      },
      backgroundImage: {
        'shine-gradient': 'linear-gradient(110deg, #7c3aed 45%, #a78bfa 50%, #7c3aed 55%)',
      },
      backgroundSize: {
        'shine-size': '200% auto',
      },
    },
  },
  plugins: [],
}

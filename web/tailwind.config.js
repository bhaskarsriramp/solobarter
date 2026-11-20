/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f2f2ff",
          100: "#e6e5ff",
          200: "#cdccff",
          300: "#adabff",
          400: "#8d8bff",
          500: "#4f4cff",
          600: "#1b17ff",
          700: "#1511d9",
          800: "#110eae",
          900: "#0c0a7a",
        },
        violet: {
          500: "#6a3cff",
          600: "#5b2cff",
        },
      },
    },
  },
  plugins: [],
}

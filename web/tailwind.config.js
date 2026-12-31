/** @type {import('tailwindcss').Config} */
export default {
  // The live site doesn't use the old app, so its classes stay out.
  content: process.env.SOLO_LAUNCH ? [
    "./src/launch.jsx",
    "./src/pages/{Discovery,discoveryParts,LandingV2,FounderDiscovery,DiscoveryAdmin,ProductDetails,ProductManager,ProductAnalytics,Promote,Community,FounderInsights,founderActivity}.jsx",
    "./src/pages/admin/**/*.jsx",
    "./src/components/{pool,trade,Skeleton}.jsx",
  ] : [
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
        purple: {
          50: "#f6f1ff",
          100: "#ece2ff",
          200: "#d9c6ff",
          600: "#7c3aed",
          700: "#6b21d6",
        },
      },
    },
  },
  plugins: [],
}

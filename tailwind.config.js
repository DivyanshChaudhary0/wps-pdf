/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        wps: {
          primary: '#e64528', // WPS Office signature coral-red/orange
          primaryHover: '#cc3b20',
          dark: '#1e2430',
          darker: '#161a22',
          light: '#f5f7fa',
          border: '#e1e5eb',
          accent: '#2d68c4'
        }
      }
    },
  },
  plugins: [],
}

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./static/index.html",
    "./static/app.js",
    "./static/embed.html",
    "./static/embed.js",
    "./static/demo_nami_embed.html",
    "./static/demo_nami_embed.js",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Newsreader"', 'Georgia', '"Times New Roman"', 'serif'],
        heading: ['"Newsreader"', '"Outfit"', 'Georgia', 'serif'],
      },
      colors: {
        warmcream: '#faf9f6',
        warmamber: '#f59e0b',
        sunset: '#f97316',
        softrose: '#fb7185',
        deepteal: '#0f766e',
        slatecharcoal: '#1c1917',
        softslate: '#292524',
      },
    },
  },
  plugins: [],
};

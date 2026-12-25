/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        "bujila-bg": "#FFFFFF",
        "bujila-outer": "#F8F7FC",
        "bujila-card": "#F3F0FF",
        "bujila-text": "#1E1650",
        "bujila-muted": "#5D5687",
        "bujila-primary": "#6C3BF5",
        "bujila-primary-edge": "#4721B8",
        "bujila-yellow": "#FFC800",
        "bujila-yellow-edge": "#C79B00",
        "bujila-coral": "#FF5D73",
        "bujila-sky": "#3DD9FF",
        "bujila-success": "#2FD46B",
        "bujila-success-edge": "#1C9A48",
        "bujila-track": "#DCD5FA",
        "bujila-danger": "#E11D48",
        "bujila-danger-bg": "#FFE4E6",
      },
    },
  },
  plugins: [],
};

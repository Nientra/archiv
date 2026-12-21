import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}", "./lib/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "#fffdf8",
          100: "#fdf6ec",
          200: "#faecd7",
          300: "#f6ddba",
        },
        peach: {
          100: "#fdeede",
          200: "#fbdcc3",
          300: "#f9c49e",
          400: "#f6a97a",
          500: "#ef8f57",
          600: "#e07a3f",
        },
        sunset: {
          400: "#f2a65e",
          500: "#e8873d",
          600: "#d96f2a",
        },
        sage: {
          100: "#e9f0e4",
          200: "#d3e2c8",
          300: "#a9c79b",
          400: "#7fae72",
          500: "#5d9151",
        },
        gold: {
          300: "#f2cd7e",
          400: "#e8b45a",
          500: "#d99a35",
        },
        cocoa: {
          500: "#8a6a52",
          600: "#6f4f3a",
          700: "#54382a",
          800: "#3d271d",
          900: "#2c1a12",
        },
        ink: "#2c1a12",
      },
      fontFamily: {
        display: ["Georgia", "'Times New Roman'", "serif"],
        sans: ["-apple-system", "BlinkMacSystemFont", "'Segoe UI'", "Roboto", "sans-serif"],
      },
      boxShadow: {
        warm: "0 10px 30px -12px rgba(180, 110, 60, 0.35)",
        "warm-sm": "0 4px 14px -6px rgba(180, 110, 60, 0.3)",
        card: "0 2px 10px rgba(120, 70, 35, 0.08)",
      },
    },
  },
  plugins: [],
};

export default config;

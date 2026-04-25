/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "rgb(var(--paper) / <alpha-value>)",
        paperDark: "rgb(var(--paper-dark) / <alpha-value>)",
        sepia: "rgb(var(--sepia) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        accent: "rgb(var(--accent) / <alpha-value>)",
        accentDeep: "rgb(var(--accent-deep) / <alpha-value>)",
        moss: "rgb(var(--moss) / <alpha-value>)",
        indieBlue: "rgb(var(--indie-blue) / <alpha-value>)",
        polaroid: "rgb(var(--polaroid) / <alpha-value>)",
      },
      fontFamily: {
        hand: ["\"Caveat\"", "\"Homemade Apple\"", "cursive"],
        marker: ["\"Permanent Marker\"", "\"Shadows Into Light\"", "cursive"],
        body: ["\"Inter\"", "system-ui", "sans-serif"],
        mono: ["\"JetBrains Mono\"", "\"Fira Code\"", "monospace"],
      },
      boxShadow: {
        brutal: "6px 6px 0 0 rgb(var(--shadow-ink) / 1)",
        brutalSm: "4px 4px 0 0 rgb(var(--shadow-ink) / 1)",
        brutalXs: "2px 2px 0 0 rgb(var(--shadow-ink) / 0.85)",
        polaroid: "0 6px 20px -2px rgba(0,0,0,0.25), 0 2px 4px -1px rgba(0,0,0,0.12)",
        tape: "0 1px 3px rgba(0,0,0,0.15)",
      },
      backgroundImage: {
        paperGrain:
          "radial-gradient(rgba(107,79,43,0.04) 1px, transparent 1px), radial-gradient(rgba(107,79,43,0.03) 1px, transparent 1px)",
      },
      backgroundSize: {
        grain: "6px 6px, 9px 9px",
      },
      keyframes: {
        rewind: {
          "0%": { transform: "translateX(0) rotate(0deg) scale(1)", filter: "none" },
          "40%": {
            transform: "translateX(40px) rotate(6deg) scale(0.98)",
            filter: "hue-rotate(-20deg) contrast(1.15) blur(0.6px)",
          },
          "100%": { transform: "translateX(-500px) rotate(-12deg) scale(0.85)", filter: "blur(2px)" },
        },
        glitch: {
          "0%,100%": { textShadow: "0 0 0 rgba(210,106,63,0)" },
          "25%": { textShadow: "-2px 0 0 rgba(210,106,63,0.85), 2px 0 0 rgba(47,72,88,0.85)" },
          "50%": { textShadow: "2px 0 0 rgba(210,106,63,0.85), -2px 0 0 rgba(47,72,88,0.85)" },
          "75%": { textShadow: "-1px 0 0 rgba(210,106,63,0.65), 1px 0 0 rgba(47,72,88,0.65)" },
        },
        drift: {
          "0%,100%": { transform: "translate3d(0,0,0)" },
          "50%": { transform: "translate3d(0,-12px,0)" },
        },
      },
      animation: {
        rewind: "rewind 640ms cubic-bezier(.6,.05,.2,1) forwards",
        glitch: "glitch 420ms steps(2) both",
        drift: "drift 9s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// Built site is served under /Labyrinth/ by nginx.
export default defineConfig({
  base: "/Labyrinth/",
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  server: {
    port: 5191,
    host: "127.0.0.1",
    proxy: {
      "/Labyrinth/api": {
        target: "http://127.0.0.1:16891",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/Labyrinth/, ""),
      },
      "/Labyrinth/media": {
        target: "http://127.0.0.1:16891",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/Labyrinth/, ""),
      },
    },
  },
  build: {
    target: "es2022",
    sourcemap: false,
    cssCodeSplit: true,
    assetsInlineLimit: 2048,
    rollupOptions: {
      output: {
        manualChunks: {
          motion: ["framer-motion"],
          icons: ["lucide-react"],
        },
      },
    },
  },
});

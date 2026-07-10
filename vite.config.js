import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    sourcemap: false,
    reportCompressedSize: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (/[\\/]node_modules[\\/](react|react-dom|react-router-dom)[\\/]/.test(id)) {
              return "react-vendor";
            }
            if (id.includes("node_modules/html2canvas")) {
              return "export-vendor";
            }
            return "vendor";
          }
        },
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    watch: {
      ignored: [
        "**/build/**",
        "**/coverage/**",
        "**/dist/**",
        "**/dist-electron/**",
        "**/.playwright-mcp/**",
      ],
    },
    proxy: {
      "/deadlock-api": {
        target: "https://api.deadlock-api.com",
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/deadlock-api(?=\/|$)/, ""),
      },
      "/deadlock-assets": {
        target: "https://assets.deadlock-api.com",
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/deadlock-assets(?=\/|$)/, ""),
      },
    },
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
  },
});

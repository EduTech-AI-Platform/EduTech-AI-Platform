import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import react from '@vitejs/plugin-react-swc'
import path from "path"
import tailwindcss from "@tailwindcss/vite"

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '')
  const gatewayTarget = env.GATEWAY_PROXY_URL || new URL(env.VITE_API_URL || '/api', 'http://localhost:8090').origin
  return {
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/api/v1": { target: gatewayTarget, changeOrigin: true },
      "/api": { target: gatewayTarget, changeOrigin: true },
      "/grading-api": {
        target: gatewayTarget,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/grading-api/, ""),
      },
      // The exact monitoring path must win over the existing user socket proxy.
      "/ws/monitoring": {
        target: gatewayTarget,
        ws: true,
        changeOrigin: true,
      },
      "/ws": {
        target: "http://localhost:5020",
        ws: true,
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    clearMocks: true,
    env: { VITE_INTERVIEW_API: "demo" },
  },
  }
})

import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "")
  const internalApiUrl = env.VITE_INTERNAL_API_URL

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": resolve(import.meta.dirname, "./src"),
      },
    },
    server: {
      proxy: internalApiUrl
        ? {
            "/internal": {
              target: internalApiUrl,
              changeOrigin: true,
            },
          }
        : undefined,
    },
  }
})

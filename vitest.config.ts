import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    // D-207：Worker 源文件在 `cloudflare/worker/`，单测同样并入 `npm run check`。
    include: ['src/**/*.test.ts', 'cloudflare/worker/src/**/*.test.ts', 'scripts/**/*.test.mjs'],
    testTimeout: 15000,
    hookTimeout: 15000,
  },
})

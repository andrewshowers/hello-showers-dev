import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5198'

export default defineConfig({
  testDir: './tests',
  use: { baseURL, serviceWorkers: 'block' },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5198 --strictPort',
    url: baseURL,
  },
})

import { defineConfig } from '@playwright/test'

const port = Number(process.env.PORT || process.env.AGENT_PORT_BASE || 5198)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('The Playwright server port must be between 1 and 65535.')
}
const baseURL = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: './tests',
  // tests/built checks the built site instead (playwright.built.config.ts).
  testIgnore: 'built/**',
  use: { baseURL, serviceWorkers: 'block' },
  webServer: {
    command: `pnpm run dev --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
  },
})

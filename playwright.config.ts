import { defineConfig } from '@playwright/test'

const port = Number(process.env.PORT || process.env.AGENT_PORT_BASE || 5198)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('The Playwright server port must be between 1 and 65535.')
}
const baseURL = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: './tests',
  use: { baseURL, serviceWorkers: 'block' },
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
  },
})

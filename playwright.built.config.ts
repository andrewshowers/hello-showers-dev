import { defineConfig } from '@playwright/test'

// Tests for the built site, served the way Cloudflare serves it: `vite
// preview` runs the build in Cloudflare's own runtime, with the same rules for
// addresses, trailing slashes and missing pages. Build first (`pnpm run
// build`); `pnpm run test:built` does both.
//
// One port above the one playwright.config.ts uses, so both can run at once.
const port = Number(process.env.PORT || process.env.AGENT_PORT_BASE || 5198) + 1
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('The Playwright server port must be between 1 and 65535.')
}
const baseURL = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: './tests/built',
  use: { baseURL, serviceWorkers: 'block' },
  webServer: {
    command: `pnpm exec vite preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
  },
})

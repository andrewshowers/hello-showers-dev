import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { pageHtml } from './vite/pageHtml.ts'

// https://vite.dev/config/
export default defineConfig({
  // cloudflare() runs the site in Cloudflare's own runtime during `pnpm run dev`,
  // so what you test locally matches what gets deployed.
  // tailwindcss() turns the Tailwind classes we use into CSS.
  // Concurrent agent runs do not need a shared debugger port.
  // pageHtml() writes an HTML file per address, for link previews (see vite/pageHtml.ts).
  plugins: [
    react(),
    tailwindcss(),
    cloudflare({ inspectorPort: process.env.AGENT_PORT_BASE ? false : undefined }),
    pageHtml(),
  ],
  build: {
    // Keep even small fonts in their own files so the security policy can
    // allow fonts from this site without also allowing data: URLs.
    assetsInlineLimit: 0,
    // Vite warns about files over 500 kB. The rack's file (three.js) is about
    // 550 kB on purpose: it loads on its own, after the page, and not on
    // phones. Warn only above that, so a new big file still gets noticed.
    chunkSizeWarningLimit: 600,
  },
})

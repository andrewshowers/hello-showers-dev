import { appendFileSync } from 'node:fs'
import { join } from 'node:path'
import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { pageHtml } from './vite/pageHtml.ts'

// Vite has copied public/_headers and knows the final names, including hashes.
// Add rules to the built copy only. HTML and files copied from public/ keep
// Cloudflare's default of checking for changes on each visit.
function cacheHashedFiles(): Plugin {
  return {
    name: 'cache-hashed-files',
    writeBundle({ dir }, bundle) {
      if (!dir) return
      const rules = Object.keys(bundle)
        .filter(name => name.startsWith('assets/'))
        .map(name => `/${name}\n  Cache-Control: public, max-age=31536000, immutable\n`)
      appendFileSync(join(dir, '_headers'), rules.join('\n'))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // tailwindcss() turns the Tailwind classes we use into CSS.
    tailwindcss(),
    // Run the site in Cloudflare's own runtime during `pnpm run dev`, so what
    // you test locally matches what gets deployed.
    // Concurrent agent runs do not need a shared debugger port.
    cloudflare({ inspectorPort: process.env.AGENT_PORT_BASE ? false : undefined }),
    cacheHashedFiles(),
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

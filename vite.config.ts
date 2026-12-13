import { cloudflare } from '@cloudflare/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // cloudflare() runs the site in Cloudflare's own runtime during `npm run dev`,
  // so what you test locally matches what gets deployed.
  plugins: [react(), cloudflare()],
})

import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // cloudflare() runs the site in Cloudflare's own runtime during `npm run dev`,
  // so what you test locally matches what gets deployed.
  // tailwindcss() turns the Tailwind classes we use into CSS.
  plugins: [react(), tailwindcss(), cloudflare()],
})

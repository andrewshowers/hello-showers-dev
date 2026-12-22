// Cloudflare config: how this site runs on Cloudflare Workers.
// Docs: https://developers.cloudflare.com/workers/
import { defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		// The Worker's name. Before a custom domain is attached, the site is
		// served at https://<name>.<your-account>.workers.dev
		name: "hello-showers-dev",
		// Which version of the Workers runtime behaviour to use. Bump it on
		// purpose, not automatically.
		compatibilityDate: "2026-12-13",
		// No server code yet: Cloudflare serves the built files directly.
		// The build writes one HTML file per address (vite/pageHtml.ts).
		assets: {
			// auto-trailing-slash (Cloudflare's default, written out here):
			// /projects/homelab is served projects/homelab.html as it is, with
			// no redirect to /projects/homelab/. Keep the files named that way
			// (not projects/homelab/index.html): likes and sign-in return to
			// the address without the slash.
			htmlHandling: "auto-trailing-slash",
			// 404-page: an address with no file gets 404.html and a 404
			// status. 404.html is the same React app, which shows "No device
			// found", and tells search engines not to list the address.
			notFoundHandling: "404-page",
		},
	},
});

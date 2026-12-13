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
		// single-page-application: unknown paths return index.html, so React
		// handles routes like /projects instead of Cloudflare answering 404.
		assets: {
			notFoundHandling: "single-page-application",
		},
	},
});

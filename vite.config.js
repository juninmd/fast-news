import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const BUILD_ID = process.env.GITHUB_SHA?.slice(0, 8) ?? Date.now().toString(36);

// Stamps the service worker with a per-build version so old caches are purged
// and clients can detect a new release.
function swVersion() {
	let outDir = "dist";
	return {
		name: "fn-sw-version",
		apply: "build",
		configResolved(c) {
			outDir = c.build.outDir;
		},
		closeBundle() {
			const file = resolve(outDir, "sw.js");
			const src = readFileSync(file, "utf8");
			writeFileSync(file, src.replaceAll("__BUILD_ID__", BUILD_ID));
		},
	};
}

// https://vite.dev/config/
export default defineConfig({
	plugins: [react(), swVersion()],
	server: {
		proxy: {
			"/api": "http://localhost:3001",
			"/health": "http://localhost:3001",
		},
	},
	build: {
		outDir: "dist",
		emptyOutDir: true,
		rollupOptions: {
			output: {
				manualChunks(id) {
					if (!id.includes("node_modules")) return;
					if (/[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return "react";
					if (id.includes("lucide-react")) return "icons";
					if (id.includes("@juninmd/sonido")) return "sonido";
				},
			},
		},
	},
	test: {
		globals: true,
		environment: "jsdom",
		setupFiles: "./src/setupTests.js",
		exclude: ["**/node_modules/**", "e2e/**", "desktop/**"],
		coverage: {
			provider: "v8",
			reporter: ["text", "json", "html"],
		},
	},
});

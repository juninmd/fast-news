// Service worker do Fast News: shell offline + cache de leitura da API.
const VERSION = "v1";
const SHELL = `fn-shell-${VERSION}`;
const ASSETS = `fn-assets-${VERSION}`;
const API = `fn-api-${VERSION}`;
const OFFLINE_URLS = ["/", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches
			.open(SHELL)
			.then((c) => c.addAll(OFFLINE_URLS))
			.then(() => self.skipWaiting()),
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys
						.filter((k) => k.startsWith("fn-") && !k.endsWith(`-${VERSION}`))
						.map((k) => caches.delete(k)),
				),
			)
			.then(() => self.clients.claim()),
	);
});

async function networkFirst(request, cacheName, fallbackUrl) {
	const cache = await caches.open(cacheName);
	try {
		const res = await fetch(request);
		if (res.ok) cache.put(request, res.clone());
		return res;
	} catch (err) {
		const hit =
			(await cache.match(request)) ||
			(fallbackUrl && (await cache.match(fallbackUrl)));
		if (hit) return hit;
		throw err;
	}
}

async function staleWhileRevalidate(request, cacheName) {
	const cache = await caches.open(cacheName);
	const hit = await cache.match(request);
	const fresh = fetch(request)
		.then((res) => {
			if (res.ok) cache.put(request, res.clone());
			return res;
		})
		.catch(() => hit);
	return hit || fresh;
}

self.addEventListener("fetch", (event) => {
	const { request } = event;
	if (request.method !== "GET") return;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;

	if (request.mode === "navigate") {
		event.respondWith(networkFirst(request, SHELL, "/"));
		return;
	}
	// Feeds, streams e áudio não passam pelo cache.
	if (/^\/api\/(feed|digests|podcast|rag|telegram)/.test(url.pathname)) return;
	if (url.pathname.startsWith("/api/") || url.pathname === "/health") {
		if (url.pathname === "/health") return;
		event.respondWith(networkFirst(request, API));
		return;
	}
	if (
		/^\/(assets|icons)\//.test(url.pathname) ||
		url.pathname === "/icon.svg"
	) {
		event.respondWith(staleWhileRevalidate(request, ASSETS));
	}
});

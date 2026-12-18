// Service worker do Fast News: shell offline + cache de leitura da API.
// __BUILD_ID__ is replaced at build time (vite.config.js) so every release gets fresh caches.
const VERSION = "__BUILD_ID__";
const API_MAX_ENTRIES = 40;
const SHELL = `fn-shell-${VERSION}`;
const ASSETS = `fn-assets-${VERSION}`;
const API = `fn-api-${VERSION}`;
const OFFLINE_URLS = ["/", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches.open(SHELL).then((c) => c.addAll(OFFLINE_URLS)),
		// No skipWaiting here: the page asks the user before swapping versions.
	);
});

self.addEventListener("message", (event) => {
	if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

// Oldest-first eviction keeps /api reads from growing without bound.
async function trim(cache, max) {
	const keys = await cache.keys();
	await Promise.all(
		keys.slice(0, Math.max(0, keys.length - max)).map((k) => cache.delete(k)),
	);
}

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

async function networkFirst(request, cacheName, fallbackUrl, maxEntries) {
	const cache = await caches.open(cacheName);
	try {
		const res = await fetch(request);
		if (res.ok) {
			await cache.put(request, res.clone());
			if (maxEntries) trim(cache, maxEntries);
		}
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
		event.respondWith(networkFirst(request, API, undefined, API_MAX_ENTRIES));
		return;
	}
	if (
		/^\/(assets|icons)\//.test(url.pathname) ||
		url.pathname === "/icon.svg"
	) {
		event.respondWith(staleWhileRevalidate(request, ASSETS));
	}
});

// Web Push: payload {title, body, url} vindo do backend (services/webPush.ts).
self.addEventListener("push", (event) => {
	event.waitUntil(showPush(event.data));
});

async function showPush(payload) {
	let data = {};
	if (payload) {
		try {
			data = await payload.json();
		} catch {
			try {
				data = { body: await payload.text() };
			} catch {
				data = {};
			}
		}
	}
	if (!data || typeof data !== "object") data = {};
	return self.registration.showNotification(
		typeof data.title === "string" && data.title ? data.title : "Fast News",
		{
			body: typeof data.body === "string" ? data.body : "",
			icon: "/icons/icon-192.png",
			badge: "/icons/icon-192.png",
			data: { url: typeof data.url === "string" && data.url ? data.url : "/" },
		},
	);
}

self.addEventListener("notificationclick", (event) => {
	event.notification.close();
	// Só abre URLs da própria origem: o payload vem de fora.
	let target = new URL("/", self.location.origin);
	try {
		const u = new URL(
			event.notification.data?.url || "/",
			self.location.origin,
		);
		if (u.origin === self.location.origin) target = u;
	} catch {
		// URL inválida: cai no destino padrão (/).
	}
	event.waitUntil(
		self.clients
			.matchAll({ type: "window", includeUncontrolled: true })
			.then((list) => {
				const open = list.find((c) => new URL(c.url).origin === target.origin);
				if (open && "navigate" in open)
					return open.navigate(target.href).then((c) => (c || open).focus());
				return self.clients.openWindow(target.href);
			}),
	);
});

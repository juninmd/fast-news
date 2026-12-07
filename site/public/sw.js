// O Fio service worker: offline reading + Web Push for new editions.
// Lives at the site base, so every path is resolved against its own scope.
const VERSION = "v1";
const PAGES = `ofio-pages-${VERSION}`;
const ASSETS = `ofio-assets-${VERSION}`;
const MAX_PAGES = 30;
const SCOPE = new URL(self.registration.scope);

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches
			.open(PAGES)
			.then((c) =>
				// One missing page must not abort the install.
				Promise.allSettled(
					[SCOPE.href, `${SCOPE.href}ultima`, `${SCOPE.href}offline.html`].map(
						(u) => c.add(u),
					),
				),
			)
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
						.filter(
							(k) => k.startsWith("ofio-") && ![PAGES, ASSETS].includes(k),
						)
						.map((k) => caches.delete(k)),
				),
			)
			.then(() => self.clients.claim()),
	);
});

async function trim(cache, max) {
	const keys = await cache.keys();
	await Promise.all(
		keys.slice(0, Math.max(0, keys.length - max)).map((k) => cache.delete(k)),
	);
}

// Pages: network first (a new edition must show up), cached copy when offline.
async function pageStrategy(request) {
	const cache = await caches.open(PAGES);
	try {
		const fresh = await fetch(request);
		if (fresh.ok) {
			await cache.put(request, fresh.clone());
			await trim(cache, MAX_PAGES);
		}
		return fresh;
	} catch {
		return (
			(await cache.match(request)) ||
			(await cache.match(`${SCOPE.href}offline.html`)) ||
			Response.error()
		);
	}
}

// Hashed build assets never change, so cache first.
async function assetStrategy(request) {
	const cache = await caches.open(ASSETS);
	const hit = await cache.match(request);
	if (hit) return hit;
	const fresh = await fetch(request);
	if (fresh.ok) await cache.put(request, fresh.clone());
	return fresh;
}

self.addEventListener("fetch", (event) => {
	const { request } = event;
	if (request.method !== "GET") return;
	const url = new URL(request.url);
	// Remote photos and the push API are never intercepted.
	if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname))
		return;
	if (request.mode === "navigate") {
		event.respondWith(pageStrategy(request));
	} else if (/\/(assets|icons)\//.test(url.pathname)) {
		event.respondWith(assetStrategy(request));
	}
});

self.addEventListener("push", (event) => {
	event.waitUntil(showPush(event.data));
});

async function showPush(payload) {
	let data = {};
	try {
		data = payload ? payload.json() : {};
	} catch {
		data = { body: payload ? await payload.text() : "" };
	}
	return self.registration.showNotification(data.title || "O Fio", {
		body: data.body || "",
		icon: `${SCOPE.href}icons/icon-192.png`,
		badge: `${SCOPE.href}icons/icon-192.png`,
		tag: "ofio-edition",
		data: { url: data.url || SCOPE.href },
	});
}

self.addEventListener("notificationclick", (event) => {
	event.notification.close();
	// The payload comes from outside: only open URLs inside this site.
	let target = SCOPE;
	try {
		const u = new URL(event.notification.data?.url || SCOPE.href, SCOPE.href);
		if (u.origin === SCOPE.origin && u.pathname.startsWith(SCOPE.pathname))
			target = u;
	} catch {
		// Invalid URL: fall back to the site root.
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

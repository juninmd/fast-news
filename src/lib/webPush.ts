export type PushState =
	| "loading"
	| "unsupported"
	| "unconfigured" // backend without VAPID keys (503)
	| "denied"
	| "off"
	| "on";

export function pushSupported(): boolean {
	return (
		typeof window !== "undefined" &&
		"serviceWorker" in navigator &&
		"PushManager" in window &&
		"Notification" in window &&
		!(
			globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }
		).Capacitor?.isNativePlatform?.()
	);
}

export function urlBase64ToUint8Array(b64: string): Uint8Array {
	const padded = (b64 + "=".repeat((4 - (b64.length % 4)) % 4))
		.replace(/-/g, "+")
		.replace(/_/g, "/");
	const raw = atob(padded);
	return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Returns the VAPID public key, or null when the backend has Web Push disabled. */
export async function fetchPublicKey(): Promise<string | null> {
	const res = await fetch("/api/push/key");
	if (res.status === 503) return null;
	if (!res.ok) throw new Error(`push key: HTTP ${res.status}`);
	const { publicKey } = (await res.json()) as { publicKey?: string };
	return publicKey || null;
}

async function post(path: string, body: unknown): Promise<void> {
	const res = await fetch(path, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
	if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
}

/** Initial state without prompting: permission + existing browser subscription + backend config. */
export async function readPushState(): Promise<PushState> {
	if (!pushSupported()) return "unsupported";
	if (Notification.permission === "denied") return "denied";
	const reg = await navigator.serviceWorker.ready;
	if (await reg.pushManager.getSubscription()) return "on";
	return (await fetchPublicKey()) ? "off" : "unconfigured";
}

export async function enablePush(): Promise<PushState> {
	const key = await fetchPublicKey();
	if (!key) return "unconfigured";
	if ((await Notification.requestPermission()) !== "granted") {
		return Notification.permission === "denied" ? "denied" : "off";
	}
	const reg = await navigator.serviceWorker.ready;
	const sub = await reg.pushManager.subscribe({
		userVisibleOnly: true,
		applicationServerKey: urlBase64ToUint8Array(key) as BufferSource,
	});
	try {
		await post("/api/push/subscribe", sub.toJSON());
	} catch (err) {
		// Don't keep a browser subscription the server never learned about.
		await sub.unsubscribe();
		throw err;
	}
	return "on";
}

export async function disablePush(): Promise<PushState> {
	const reg = await navigator.serviceWorker.ready;
	const sub = await reg.pushManager.getSubscription();
	if (sub) {
		await post("/api/push/unsubscribe", { endpoint: sub.endpoint }).catch(
			() => undefined,
		);
		await sub.unsubscribe();
	}
	return "off";
}

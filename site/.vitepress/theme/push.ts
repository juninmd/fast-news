// Web Push for the static site: subscriptions live in the fast-news backend
// (same VAPID keys and endpoints as the main app), on the "edition" channel.
const API = (
	import.meta.env.VITE_PUSH_API_URL ??
	"https://fast-news.antonio-code.duckdns.org"
).replace(/\/$/, "");

export type PushState =
	| "loading"
	| "unsupported"
	| "unconfigured"
	| "denied"
	| "off"
	| "on";

export function pushSupported(): boolean {
	return (
		typeof window !== "undefined" &&
		"serviceWorker" in navigator &&
		"PushManager" in window &&
		"Notification" in window
	);
}

export function urlBase64ToUint8Array(b64: string): Uint8Array {
	const padded = (b64 + "=".repeat((4 - (b64.length % 4)) % 4))
		.replace(/-/g, "+")
		.replace(/_/g, "/");
	return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

async function fetchPublicKey(): Promise<string | null> {
	const res = await fetch(`${API}/api/push/key`);
	if (res.status === 503) return null;
	if (!res.ok) throw new Error(`push key: HTTP ${res.status}`);
	return ((await res.json()) as { publicKey?: string }).publicKey || null;
}

async function post(path: string, body: unknown): Promise<void> {
	const res = await fetch(`${API}${path}`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
	if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
}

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
	if ((await Notification.requestPermission()) !== "granted")
		return Notification.permission === "denied" ? "denied" : "off";
	const reg = await navigator.serviceWorker.ready;
	const sub = await reg.pushManager.subscribe({
		userVisibleOnly: true,
		applicationServerKey: urlBase64ToUint8Array(key) as BufferSource,
	});
	try {
		await post("/api/push/subscribe", { ...sub.toJSON(), channel: "edition" });
	} catch (err) {
		// Do not keep a browser subscription the server never learned about.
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

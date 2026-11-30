// Registra o service worker (PWA). Ignorado no app nativo (Capacitor), em dev
// e em navegadores sem suporte.
export function registerServiceWorker() {
	if (!("serviceWorker" in navigator)) return;
	if (import.meta.env.DEV) return;
	if (globalThis.Capacitor?.isNativePlatform?.()) return;
	window.addEventListener("load", () => {
		navigator.serviceWorker.register("/sw.js").catch((err) => {
			console.warn("[pwa] service worker não registrado:", err);
		});
	});
}

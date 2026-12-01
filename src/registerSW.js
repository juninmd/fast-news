export const SW_UPDATE_EVENT = "fn:sw-update";

// Registra o service worker (PWA). Ignorado no app nativo (Capacitor), em dev
// e em navegadores sem suporte. Quando há versão nova esperando, dispara
// SW_UPDATE_EVENT com `applyUpdate` (troca de versão só com consentimento).
export function registerServiceWorker() {
	if (!("serviceWorker" in navigator)) return;
	if (import.meta.env.DEV) return;
	if (globalThis.Capacitor?.isNativePlatform?.()) return;
	window.addEventListener("load", async () => {
		let reg;
		try {
			reg = await navigator.serviceWorker.register("/sw.js");
		} catch (err) {
			console.warn("[pwa] service worker não registrado:", err);
			return;
		}
		const announce = (worker) =>
			window.dispatchEvent(
				new CustomEvent(SW_UPDATE_EVENT, {
					detail: {
						applyUpdate: () => worker.postMessage({ type: "SKIP_WAITING" }),
					},
				}),
			);
		// Primeira instalação não tem controller: nada a avisar.
		if (reg.waiting && navigator.serviceWorker.controller)
			announce(reg.waiting);
		reg.addEventListener("updatefound", () => {
			const w = reg.installing;
			w?.addEventListener("statechange", () => {
				if (w.state === "installed" && navigator.serviceWorker.controller)
					announce(w);
			});
		});
		let reloading = false;
		navigator.serviceWorker.addEventListener("controllerchange", () => {
			if (reloading) return;
			reloading = true;
			window.location.reload();
		});
		// Aba aberta por dias também descobre releases.
		setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000);
	});
}

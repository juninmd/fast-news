import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/manrope";
import { ToastProvider } from "@juninmd/sonido";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
// Só o CSS dos componentes do Sonido que o app usa: o pacote completo pesa ~450 KB.
import "@juninmd/sonido/css/base.css";
import "@juninmd/sonido/css/Badge.css";
import "@juninmd/sonido/css/EmptyState.css";
import "@juninmd/sonido/css/ErrorBoundary.css";
import "@juninmd/sonido/css/Kbd.css";
import "@juninmd/sonido/css/Skeleton.css";
import "@juninmd/sonido/css/StatTile.css";
import "@juninmd/sonido/css/Tabs.css";
import "@juninmd/sonido/css/Toast.css";
import { installNativeFetch } from "./apiBase";
import Root from "./Root";
import { registerServiceWorker } from "./registerSW";

installNativeFetch();
registerServiceWorker();

createRoot(document.getElementById("root")).render(
	<StrictMode>
		<ToastProvider>
			<Root />
		</ToastProvider>
	</StrictMode>,
);

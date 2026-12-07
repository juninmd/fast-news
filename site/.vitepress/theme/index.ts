import type { Theme } from "vitepress";
import DefaultTheme from "vitepress/theme";
import EditionList from "./EditionList.vue";
import Layout from "./Layout.vue";
import "./style.css";

export default {
	extends: DefaultTheme,
	Layout,
	enhanceApp({ app }) {
		app.component("EditionList", EditionList);
		if (typeof window !== "undefined" && import.meta.env.PROD)
			registerServiceWorker();
	},
} satisfies Theme;

function registerServiceWorker(): void {
	if (!("serviceWorker" in navigator)) return;
	const base = import.meta.env.BASE_URL;
	window.addEventListener("load", () => {
		navigator.serviceWorker
			.register(`${base}sw.js`, { scope: base })
			.catch(() => undefined);
	});
}

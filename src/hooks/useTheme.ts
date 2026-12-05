import { useEffect, useState } from "react";

type Theme = "light" | "dark";

export function useTheme() {
	const [theme, setTheme] = useState<Theme>(() => {
		if (typeof window !== "undefined") {
			try {
				const stored = localStorage.getItem("theme") as Theme;
				if (stored) return stored;
			} catch {
				// storage blocked: fall back to the default theme
			}
			return "dark";
		}
		return "dark";
	});

	useEffect(() => {
		const root = document.documentElement;
		try {
			localStorage.setItem("theme", theme);
		} catch {
			// a blocked write must not stop the theme from applying
		}

		if (theme === "dark") {
			root.classList.add("dark");
		} else {
			root.classList.remove("dark");
		}
		// Sonido lê `data-theme`; o app continua lendo a classe `.dark`.
		root.dataset.theme = theme;
		document
			.querySelector('meta[name="theme-color"]')
			?.setAttribute("content", theme === "dark" ? "#0f0f0f" : "#eef1f5");
	}, [theme]);

	const toggleTheme = () => {
		setTheme((prev) => (prev === "dark" ? "light" : "dark"));
	};

	return { theme, setTheme, toggleTheme };
}

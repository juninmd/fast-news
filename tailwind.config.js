/** @type {import('tailwindcss').Config} */
export default {
	darkMode: "class",
	content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
	theme: {
		extend: {
			colors: {
				canvas: "var(--canvas)",
				panel: "var(--panel)",
				strong: "var(--strong)",
				muted: "var(--muted)",
				faint: "var(--faint)",
				ink: "var(--ink)",
				bg: {
					primary: "var(--bg-primary)",
					secondary: "var(--bg-secondary)",
					tertiary: "var(--bg-tertiary)",
				},
				text: {
					primary: "var(--text-primary)",
					secondary: "var(--text-secondary)",
				},
				accent: {
					primary: "var(--accent-primary)",
					secondary: "var(--accent-secondary)",
					tertiary: "var(--accent-tertiary)",
				},
				// Status text that passes AA on panels in both themes.
				tone: {
					ok: "var(--tone-ok)",
					warn: "var(--tone-warn)",
					danger: "var(--tone-danger)",
				},
				glow: "var(--accent-glow)",
				border: {
					subtle: "var(--border-subtle)",
				},
				glass: {
					fill: "var(--glass-fill)",
					edge: "var(--glass-edge)",
				},
			},
			fontFamily: {
				display: [
					"Bricolage Grotesque Variable",
					"Bricolage Grotesque",
					"system-ui",
					"sans-serif",
				],
				sans: ["Manrope Variable", "Manrope", "system-ui", "sans-serif"],
				mono: [
					"JetBrains Mono Variable",
					"JetBrains Mono",
					"ui-monospace",
					"monospace",
				],
				numbers: [
					"JetBrains Mono Variable",
					"JetBrains Mono",
					"ui-monospace",
					"monospace",
				],
			},
			animation: {
				"glow-pulse": "glow-pulse 2s ease-in-out infinite",
				"slide-up": "slide-up 0.3s ease-out",
				"fade-in": "fade-in 0.3s ease-out",
				shimmer: "shimmer 2s linear infinite",
			},
			keyframes: {
				"glow-pulse": {
					"0%, 100%": { boxShadow: "0 0 20px rgba(99, 102, 241, 0.3)" },
					"50%": { boxShadow: "0 0 40px rgba(99, 102, 241, 0.6)" },
				},
				"slide-up": {
					"0%": { transform: "translateY(10px)", opacity: "0" },
					"100%": { transform: "translateY(0)", opacity: "1" },
				},
				"fade-in": {
					"0%": { opacity: "0" },
					"100%": { opacity: "1" },
				},
				shimmer: {
					"0%": { backgroundPosition: "-200% 0" },
					"100%": { backgroundPosition: "200% 0" },
				},
			},
			boxShadow: {
				glow: "0 0 30px var(--accent-glow)",
				"glow-lg": "0 0 60px var(--accent-glow)",
				glass:
					"inset 0 1px 0 0 var(--glass-edge), 0 8px 30px rgba(4, 6, 16, 0.35)",
			},
		},
	},
	plugins: [],
};

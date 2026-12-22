import { ErrorBoundary, useToast } from "@juninmd/sonido";
import { useCallback, useEffect, useState } from "react";
import { useTheme } from "../hooks";
import { readEntryLink, seedFromId } from "./entryLink";
import { ReaderScreen } from "./ReaderScreen";
import { SavedScreen } from "./SavedScreen";
import { SearchScreen } from "./SearchScreen";
import { TabBar } from "./TabBar";
import { TodayScreen } from "./TodayScreen";
import { TrendingScreen } from "./TrendingScreen";
import type { Tab } from "./types";
import { useReaderHistory } from "./useReaderHistory";

/** Screens stay mounted once visited, so feed position and data survive tab switches. */
function Panel({
	active,
	children,
}: {
	active: boolean;
	children: React.ReactNode;
}) {
	return (
		<div
			inert={!active}
			aria-hidden={!active}
			className={`absolute inset-0 ${active ? "" : "invisible"}`}
		>
			{children}
		</div>
	);
}

export default function MobileApp() {
	const [tab, setTab] = useState<Tab>("today");
	const [visited, setVisited] = useState<Set<Tab>>(new Set(["today"]));
	const { reading, open: openReader, close: closeReader } = useReaderHistory();
	const [pendingQuery, setPendingQuery] = useState<string | null>(null);
	const { toggleTheme } = useTheme();
	// Same Sonido toast as the desktop app: one look, one live region.
	const pushToast = useToast();
	const toast = useCallback(
		(message: string) => pushToast({ title: message, duration: 2200 }),
		[pushToast],
	);

	const go = useCallback((next: Tab) => {
		setTab(next);
		setVisited((v) => (v.has(next) ? v : new Set(v).add(next)));
	}, []);

	const searchFor = useCallback(
		(term: string) => {
			setPendingQuery(term);
			go("search");
		},
		[go],
	);

	// Telegram, Web Push, PWA shortcuts and the share target all arrive as URLs.
	useEffect(() => {
		const link = readEntryLink(window.location.search);
		if (link.tab) go(link.tab);
		if (link.shared) searchFor(link.shared);
		if (link.articleId) {
			if (!window.history.state?.fnReader)
				window.history.replaceState({}, "", window.location.pathname);
			openReader(seedFromId(link.articleId));
		} else if (link.tab || link.shared) {
			window.history.replaceState({}, "", window.location.pathname);
		}
	}, [go, searchFor, openReader]);

	// Android back button: close the reader, then go back to Today, then leave the app.
	useEffect(() => {
		const cap = (
			globalThis as {
				Capacitor?: { isNativePlatform?: () => boolean };
			}
		).Capacitor;
		if (!cap?.isNativePlatform?.()) return;
		let remove: (() => void) | undefined;
		let cancelled = false;
		import("@capacitor/app").then(({ App }) =>
			App.addListener("backButton", () => {
				if (reading) closeReader();
				else if (tab !== "today") go("today");
				else App.exitApp();
			}).then((h) => {
				if (cancelled) h.remove();
				else remove = () => h.remove();
			}),
		);
		return () => {
			cancelled = true;
			remove?.();
		};
	}, [reading, tab, go, closeReader]);

	return (
		<div className="fixed inset-0 flex flex-col bg-bg-primary text-text-primary">
			<main id="conteudo" tabIndex={-1} className="relative min-h-0 flex-1">
				<ErrorBoundary
					resetKeys={[tab]}
					title="Esta tela não carregou"
					description="As outras abas seguem funcionando. Tente de novo."
				>
					<Panel active={tab === "today"}>
						<TodayScreen
							onOpen={openReader}
							onToggleTheme={toggleTheme}
							onSearch={() => go("search")}
						/>
					</Panel>
					{visited.has("trending") && (
						<Panel active={tab === "trending"}>
							<TrendingScreen onSelectTerm={searchFor} />
						</Panel>
					)}
					{visited.has("search") && (
						<Panel active={tab === "search"}>
							<SearchScreen
								onOpen={openReader}
								pendingQuery={pendingQuery}
								onQueryConsumed={() => setPendingQuery(null)}
							/>
						</Panel>
					)}
					{visited.has("saved") && (
						<Panel active={tab === "saved"}>
							<SavedScreen onOpen={openReader} />
						</Panel>
					)}
				</ErrorBoundary>
			</main>

			<TabBar active={tab} onChange={go} />

			{reading && (
				<ReaderScreen
					key={reading.id}
					seed={reading}
					onClose={closeReader}
					onToast={toast}
				/>
			)}
		</div>
	);
}

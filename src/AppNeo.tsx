import {
	Badge,
	ErrorBoundary,
	Kbd,
	useToast as useSonidoToast,
} from "@juninmd/sonido";
import {
	Activity,
	AlertTriangle,
	Bookmark,
	Clock,
	History,
	Moon,
	RefreshCw,
	Search,
	SlidersHorizontal,
	Sun,
} from "lucide-react";
import {
	type CSSProperties,
	lazy,
	Suspense,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import {
	ArticleShelf,
	CategoryTabs,
	EmptyState,
	NewsCard,
	SearchFilters,
	SkeletonCard,
	StatusPanel,
} from "./components/NeoEditorial";
import {
	activeFilterCount,
	BriefingView,
	CommandPalette,
	DEFAULT_FILTERS,
	type FeedFilters,
	FilterDrawer,
	type PaletteCommand,
	type PulsoView,
	Rail,
	VIEW_LABELS,
	WordsView,
} from "./components/Pulso";
import {
	auroraTint,
	useCardTilt,
	withViewTransition,
} from "./components/Pulso/motion";
import {
	IntelligencePanel,
	StoryCard,
	StoryDetailModal,
} from "./components/StoryIntelligence";
import { useNews, useTheme } from "./hooks";
import { useBookmarks } from "./hooks/useBookmarks";
import type { CoverageLink } from "./hooks/useNews";
import { useReaderControls } from "./hooks/useReaderControls";
import { useReaderEntry } from "./hooks/useReaderEntry";
import { useReadingHistory } from "./hooks/useReadingHistory";
import { useSentinel } from "./hooks/useSentinel";
import type { ArticleNode, GraphEdge } from "./hooks/useStories";
import { useGlobalGraph, useStories, useStoryDetail } from "./hooks/useStories";
import { useTranslatedTitles } from "./hooks/useTranslatedTitles";
import { useTrends } from "./hooks/useTrends";
import { activeControlCount, applyReaderControls } from "./lib/readerControls";
import {
	DEFAULT_SEARCH_FILTERS,
	filterResults,
	type SearchFilterState,
} from "./lib/searchFilters";
import { readEntryLink } from "./mobile/entryLink";
import "./styles/animations.css";
import "./styles/pulso.css";
import "./styles/aurora.css";

// Heavy, view-specific code stays out of the entry chunk.
const loadArticleModal = () => import("./components/NeoEditorial/ArticleModal");
const ArticleModal = lazy(() =>
	loadArticleModal().then((m) => ({ default: m.ArticleModal })),
);
const CorrelationGraph = lazy(() =>
	import("./components/StoryIntelligence/CorrelationGraph").then((m) => ({
		default: m.CorrelationGraph,
	})),
);

const VIEW_KEY = "fn_view";
const VIEWS = Object.keys(VIEW_LABELS) as PulsoView[];

const EXPORTS = [
	["RSS", "/api/feed.xml"],
	["JSON", "/api/feed.json"],
	["OPML", "/api/sources/opml"],
	["Podcast", "/api/podcast.xml"],
] as const;

/** Bento rhythm: a big lead, then wide tiles every few cards. */
function variantFor(i: number): "featured" | "compact" | "standard" {
	if (i % 11 === 0) return "featured";
	if (i % 11 === 5 || i % 11 === 9) return "compact";
	return "standard";
}

function initialView(): PulsoView {
	// PWA shortcuts open a specific view: /?view=words
	const asked = new URLSearchParams(window.location.search).get("view");
	if (asked && VIEWS.includes(asked as PulsoView)) return asked as PulsoView;
	try {
		const v = localStorage.getItem(VIEW_KEY) as PulsoView | null;
		if (v && VIEWS.includes(v)) return v;
	} catch {
		// storage blocked: start on the briefing
	}
	return "briefing";
}

function App() {
	const [activeCategory, setActiveCategory] = useState("Todas");
	const [activeView, setActiveView] = useState<PulsoView>(initialView);
	const [selectedStoryId, setSelectedStoryId] = useState<string | null>(null);
	const {
		articleId: selectedArticleId,
		open: openReader,
		close: closeArticle,
	} = useReaderEntry();
	// Cards ask for the credibility analysis; other lists only open the text.
	const [analyzeId, setAnalyzeId] = useState<string | null>(null);
	const [searchResults, setSearchResults] = useState<unknown[] | null>(null);
	const [searchQuery, setSearchQuery] = useState("");
	const [searchStatus, setSearchStatus] = useState<
		"done" | "loading" | "error"
	>("done");
	// Newest search wins: a slow answer must not replace the one on screen.
	const searchRequest = useRef(0);
	const [searchFilters, setSearchFilters] = useState<SearchFilterState>(
		DEFAULT_SEARCH_FILTERS,
	);
	const [searchGraph, setSearchGraph] = useState<{
		nodes: ArticleNode[];
		edges: GraphEdge[];
	} | null>(null);
	const [company, setCompany] = useState<string | undefined>();
	const [filters, setFilters] = useState<FeedFilters>(DEFAULT_FILTERS);
	const [drawerOpen, setDrawerOpen] = useState(false);
	const [paletteOpen, setPaletteOpen] = useState(false);
	const [paletteQuery, setPaletteQuery] = useState("");
	const [recentSearches, setRecentSearches] = useState<string[]>([]);
	const [cursor, setCursor] = useState(-1);

	const storiesEnabled =
		activeView === "stories" || activeView === "intelligence";
	const {
		stories,
		loading: storiesLoading,
		error: storiesError,
	} = useStories(activeCategory, storiesEnabled);
	const {
		detail: storyDetail,
		loading: detailLoading,
		error: detailError,
	} = useStoryDetail(selectedStoryId);
	const {
		graph,
		loading: graphLoading,
		error: graphError,
	} = useGlobalGraph(activeCategory, activeView === "graph");
	const { theme, toggleTheme } = useTheme();
	const { markRead, history: readHistory } = useReadingHistory();
	const { bookmarks } = useBookmarks();
	const { controls } = useReaderControls();
	const { report: trends } = useTrends(24, paletteOpen);
	const pushToast = useSonidoToast();

	const {
		articles: originalArticles,
		loading,
		error,
		refetch,
		loadMore,
		hasMore,
	} = useNews({
		category: activeCategory,
		company,
		scope: filters.scope,
		minCredibility:
			filters.minCredibility > 0 ? filters.minCredibility : undefined,
		politicalBias:
			filters.politicalBias !== "all" ? filters.politicalBias : undefined,
		excludeMilitant: filters.excludeMilitant ? true : undefined,
		group: filters.groupSources,
	});
	const translated = useTranslatedTitles(originalArticles, filters.lang);
	// Muted sources, words and themes leave the feed; saved and read-later lists
	// keep using `translated` so a mute never makes a saved article vanish.
	const articles = useMemo(
		() => applyReaderControls(translated, controls),
		[translated, controls],
	);

	const mainRef = useRef<HTMLDivElement>(null);
	useCardTilt(mainRef);

	const go = useCallback((v: PulsoView) => {
		withViewTransition(() => {
			setActiveView(v);
			setCursor(-1);
		});
		try {
			localStorage.setItem(VIEW_KEY, v);
		} catch {
			// remembering the view is a convenience only
		}
		window.scrollTo({ top: 0 });
	}, []);

	const clearFilters = useCallback(() => {
		setFilters(DEFAULT_FILTERS);
		setCompany(undefined);
		setActiveCategory("Todas");
	}, []);

	const notify = useCallback(
		(message: string) => pushToast({ title: message, duration: 2600 }),
		[pushToast],
	);

	// Open article from Telegram (?id=<uuid>) or Web Push (?article=<uuid>) deep link
	useEffect(() => {
		const { articleId } = readEntryLink(window.location.search);
		if (!articleId) return;
		// Closing the article must land on the app, not reopen the link.
		if (!window.history.state?.fnReader)
			window.history.replaceState({}, "", window.location.pathname);
		openReader(articleId);
	}, [openReader]);

	const openArticle = useCallback(
		(id: string, title?: string) => {
			openReader(id);
			if (title) markRead(id, title);
		},
		[markRead, openReader],
	);

	const handleSearch = useCallback(
		(query: string) => {
			const q = query.trim();
			if (!q) return;
			if (q.length < 2) {
				notify("Digite pelo menos 2 letras para buscar.");
				return;
			}
			const mine = ++searchRequest.current;
			setRecentSearches((prev) =>
				[q, ...prev.filter((s) => s !== q)].slice(0, 5),
			);
			setSearchQuery(q);
			setSearchFilters(DEFAULT_SEARCH_FILTERS);
			setSearchResults([]);
			setSearchGraph(null);
			setSearchStatus("loading");
			go("feed");
			fetch(`/api/rag/search?q=${encodeURIComponent(q)}&limit=30`)
				.then((r) => {
					if (!r.ok) throw new Error(`HTTP ${r.status}`);
					return r.json();
				})
				.then((d) => {
					if (mine !== searchRequest.current) return;
					setSearchResults((d.results ?? []).map(toCardArticle));
					setSearchGraph(d.graph ?? null);
					setSearchStatus("done");
				})
				.catch(() => {
					if (mine === searchRequest.current) setSearchStatus("error");
				});
		},
		[go, notify],
	);

	// Web Share Target (manifest share_target) runs a semantic search.
	useEffect(() => {
		const p = new URLSearchParams(window.location.search);
		const shared = (
			p.get("share_title") ||
			p.get("share_text") ||
			p.get("share_url") ||
			""
		).trim();
		if (![...p.keys()].some((k) => k.startsWith("share_"))) return;
		window.history.replaceState({}, "", window.location.pathname);
		if (shared) handleSearch(shared.slice(0, 200));
	}, [handleSearch]);

	const clearSearch = () => {
		searchRequest.current++;
		setSearchStatus("done");
		setSearchResults(null);
		setSearchGraph(null);
		setSearchQuery("");
		setSearchFilters(DEFAULT_SEARCH_FILTERS);
	};

	const handleSummarize = useCallback(
		(id: string, title?: string) => {
			setAnalyzeId(id);
			openArticle(id, title);
		},
		[openArticle],
	);

	const openPalette = useCallback((q = "") => {
		setPaletteQuery(q);
		setPaletteOpen(true);
	}, []);

	// Infinite scroll on the feed: an observer at the end of the list, so
	// scrolling never forces a layout read (the old listener read offsetHeight).
	const feedEnd = useSentinel(() => {
		if (hasMore && !loading && !searchResults) loadMore();
	});

	const visibleResults = useMemo(
		() =>
			searchResults === null
				? null
				: filterResults(
						searchResults as Array<Parameters<typeof NewsCard>[0]>,
						searchFilters,
					),
		[searchResults, searchFilters],
	);
	const feedList = (visibleResults ?? articles) as Array<
		Parameters<typeof NewsCard>[0]
	>;

	// Stable card callbacks keep the memoized NewsCards from re-rendering when
	// only the cursor, a toast or the palette changes. The ref holds the
	// latest lists so the callback never goes stale.
	const listsRef = useRef({ feed: feedList, all: translated });
	listsRef.current = { feed: feedList, all: translated };
	const summarizeCard = useCallback(
		(id: string) => {
			const { feed, all } = listsRef.current;
			const article =
				feed.find((a) => a.id === id) ?? all.find((a) => a.id === id);
			handleSummarize(id, article?.title);
		},
		[handleSummarize],
	);
	const shareCard = useCallback(
		() => notify("Abrindo a reportagem original"),
		[notify],
	);

	useEffect(() => {
		if (!detailError) return;
		notify("Não foi possível abrir esta história. Tente de novo.");
		setSelectedStoryId(null);
	}, [detailError, notify]);

	// Warm the reader chunk while online, so the service worker has it offline.
	useEffect(() => {
		const t = setTimeout(() => {
			loadArticleModal().catch(() => undefined);
		}, 2000);
		return () => clearTimeout(t);
	}, []);

	// Global shortcuts: ⌘K / "/" palette, J/K move, O open, S save, F filters.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
				e.preventDefault();
				setPaletteOpen((o) => !o);
				return;
			}
			const t = e.target as HTMLElement;
			if (
				paletteOpen ||
				drawerOpen ||
				selectedArticleId ||
				e.metaKey ||
				e.ctrlKey ||
				e.altKey ||
				t.closest("input, textarea, select, [contenteditable]")
			)
				return;
			if (e.key === "/") {
				e.preventDefault();
				openPalette();
				return;
			}
			if (e.key === "f" && activeView === "feed") {
				setDrawerOpen(true);
				return;
			}
			if (activeView !== "feed" || feedList.length === 0) return;
			const cards = document.querySelectorAll<HTMLElement>("[data-card]");
			if (e.key === "j" || e.key === "k") {
				e.preventDefault();
				const next = Math.max(
					0,
					Math.min(cards.length - 1, cursor + (e.key === "j" ? 1 : -1)),
				);
				setCursor(next);
				cards[next]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
			}
			const current = cursor >= 0 ? feedList[cursor] : undefined;
			if (!current) return;
			if (e.key === "o" || e.key === "Enter") {
				handleSummarize(current.id, current.title);
			}
			if (e.key === "s") {
				cards[cursor]
					?.querySelector<HTMLButtonElement>("button[data-save]")
					?.click();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [
		paletteOpen,
		drawerOpen,
		selectedArticleId,
		activeView,
		feedList,
		cursor,
		handleSummarize,
		openPalette,
	]);

	const commands = useMemo<PaletteCommand[]>(
		() => [
			...VIEWS.map((v) => ({
				id: `go-${v}`,
				label: `Ir para ${VIEW_LABELS[v]}`,
				run: () => go(v),
			})),
			{
				id: "filters",
				label: "Abrir filtros do feed",
				hint: "F",
				run: () => {
					go("feed");
					setDrawerOpen(true);
				},
			},
			{
				id: "theme",
				label: theme === "dark" ? "Usar tema claro" : "Usar tema escuro",
				run: toggleTheme,
			},
			{
				id: "scope",
				label: filters.scope === "ai" ? "Mostrar todas as editorias" : "Só IA",
				run: () =>
					setFilters((f) => ({
						...f,
						scope: f.scope === "ai" ? "all" : "ai",
					})),
			},
			{
				id: "reset",
				label: "Limpar filtros",
				run: clearFilters,
			},
			...EXPORTS.map(([label, href]) => ({
				id: `export-${label}`,
				label: `Abrir feed ${label}`,
				run: () => window.open(href, "_blank", "noopener"),
			})),
			{
				id: "jornal",
				label: "Abrir o jornal O Fio",
				run: () =>
					window.open("https://juninmd.github.io/fast-news/", "_blank"),
			},
		],
		[go, theme, toggleTheme, filters.scope, clearFilters],
	);

	const filterCount = activeFilterCount(
		filters,
		(company ? 1 : 0) + activeControlCount(controls),
	);

	return (
		<div
			className="pulso-shell bg-bg-primary text-text-primary"
			style={
				auroraTint(activeCategory)
					? ({
							"--aurora-tint": auroraTint(activeCategory),
						} as CSSProperties)
					: undefined
			}
		>
			<div className="pulso-aurora" aria-hidden>
				<i />
				<i />
				<i />
			</div>
			<div className="pulso-progress" aria-hidden />
			<Rail
				active={activeView}
				onChange={go}
				counts={{
					bookmarks: bookmarks.length,
					readlater: controls.readLater.length,
					history: readHistory.length,
				}}
			/>

			<div ref={mainRef} className="pulso-main min-w-0">
				<header className="pulso-topbar">
					<h1
						key={activeView}
						className="pulso-title"
						aria-label={VIEW_LABELS[activeView]}
					>
						{[...VIEW_LABELS[activeView]].map((ch, i) => (
							<span
								key={i}
								aria-hidden
								style={{ animationDelay: `${i * 28}ms` }}
							>
								{ch}
							</span>
						))}
					</h1>
					<span className="hidden items-center gap-2 text-[13px] font-semibold text-tone-danger xl:flex">
						<span className="pulso-live-dot" />
						Ao vivo
					</span>
					<button
						type="button"
						className="pulso-cmdk"
						onClick={() => openPalette()}
					>
						<Search className="h-4 w-4 shrink-0" />
						<span className="pulso-cmdk-label truncate">
							Buscar por significado, ou um comando…
						</span>
						<Kbd className="pulso-cmdk-kbd">⌘K</Kbd>
					</button>
					<button
						type="button"
						className="pulso-icon-btn"
						onClick={() => setDrawerOpen(true)}
						aria-label="Filtros"
						title="Filtros"
					>
						<SlidersHorizontal className="h-4 w-4" />
						{filterCount > 0 && (
							<Badge
								tone="accent"
								appearance="solid"
								className="pulso-count-badge"
							>
								{filterCount}
							</Badge>
						)}
					</button>
					<button
						type="button"
						className="pulso-icon-btn"
						onClick={toggleTheme}
						aria-label="Alternar tema"
						title="Alternar tema"
					>
						{theme === "dark" ? (
							<Sun className="h-4 w-4" />
						) : (
							<Moon className="h-4 w-4" />
						)}
					</button>
				</header>

				<main
					id="conteudo"
					tabIndex={-1}
					key={activeView}
					className="pulso-view"
				>
					<ErrorBoundary
						resetKeys={[activeView]}
						title="Esta tela não carregou"
						description="As outras telas seguem funcionando. Tente de novo ou troque de aba."
					>
						{activeView === "briefing" && (
							<BriefingView
								scope={filters.scope}
								onScopeChange={(scope) => setFilters((f) => ({ ...f, scope }))}
								onOpenArticle={openArticle}
								onSearch={(term) => openPalette(term)}
								onSeeFeed={() => go("feed")}
								onOpenWords={() => go("words")}
								headlines={articles.slice(0, 12)}
							/>
						)}

						{activeView === "feed" && (
							<>
								<CategoryTabs
									activeCategory={activeCategory}
									onCategoryChange={(category) => {
										setActiveCategory(category);
										clearSearch();
									}}
								/>
								<div className="mb-4 flex flex-wrap items-center gap-2">
									<button
										type="button"
										className="pulso-chip"
										onClick={() => setDrawerOpen(true)}
									>
										<SlidersHorizontal className="h-3.5 w-3.5" />
										Filtros{filterCount > 0 ? ` · ${filterCount}` : ""}
									</button>
									<span className="flex-1" />
									<span className="pulso-eyebrow hidden tabular-nums sm:inline">
										{feedList.length} matérias · J/K navega · O abre · S salva
									</span>
								</div>

								{searchResults !== null && (
									<div className="pulso-panel mb-5 p-4">
										<div className="mb-3 flex flex-wrap items-center gap-2">
											<p className="text-sm font-semibold" role="status">
												{searchStatus === "loading"
													? `Buscando “${searchQuery}”…`
													: searchStatus === "error"
														? `A busca por “${searchQuery}” não respondeu.`
														: `${visibleResults?.length ?? 0} de ${searchResults.length} resultados para “${searchQuery}”`}
											</p>
											{searchStatus === "error" && (
												<button
													type="button"
													className="pulso-chip"
													onClick={() => handleSearch(searchQuery)}
												>
													Tentar de novo
												</button>
											)}
											<button
												type="button"
												onClick={clearSearch}
												className="ml-auto text-xs font-semibold text-accent-primary hover:underline"
											>
												Limpar busca
											</button>
										</div>
										{searchResults.length > 0 && (
											<SearchFilters
												items={
													searchResults as Array<{
														source: string;
														category: string;
													}>
												}
												value={searchFilters}
												onChange={setSearchFilters}
											/>
										)}
										{searchStatus === "done" &&
											visibleResults?.length === 0 && (
												<p className="py-3 text-sm text-text-secondary">
													{searchResults.length === 0
														? "Nada encontrado nos últimos 90 dias. Tente outras palavras."
														: "Nenhum resultado com esses filtros."}
												</p>
											)}
										{searchGraph && searchGraph.nodes.length > 1 && (
											<Suspense fallback={<div className="pulso-graph-slot" />}>
												<CorrelationGraph
													nodes={searchGraph.nodes}
													edges={searchGraph.edges}
													stories={[]}
													height={260}
													onNodeClick={(n) => window.open(n.url, "_blank")}
												/>
											</Suspense>
										)}
									</div>
								)}

								{error && (
									<div className="pulso-error" role="alert">
										<AlertTriangle aria-hidden />
										<strong>O feed não carregou</strong>
										<p>{error.message}</p>
										<button
											type="button"
											onClick={refetch}
											className="pulso-btn"
										>
											<RefreshCw className="h-4 w-4" aria-hidden />
											Tentar de novo
										</button>
									</div>
								)}

								<div className="pulso-bento">
									{(searchResults === null
										? loading
										: searchStatus === "loading") && feedList.length === 0
										? Array.from({ length: 6 }).map((_, i) => (
												<SkeletonCard key={i} />
											))
										: feedList.map((article, i) => (
												<div
													key={article.id}
													className={`contents ${cursor === i ? "[&>article]:outline-2 [&>article]:outline-offset-2 [&>article]:outline-accent-primary [&>article]:outline" : ""}`}
												>
													<NewsCard
														{...article}
														highlight={searchResults ? searchQuery : undefined}
														variant={variantFor(i)}
														onShare={shareCard}
														onSummarize={summarizeCard}
													/>
												</div>
											))}
								</div>

								{!loading &&
									!error &&
									feedList.length === 0 &&
									searchResults === null && (
										<div className="py-16 text-center text-text-secondary">
											<p className="font-display text-xl font-bold text-text-primary">
												Nada passa por esses filtros
											</p>
											<p className="mt-1">
												Afrouxe a credibilidade ou volte para “Todas”.
											</p>
											<button
												type="button"
												className="pulso-chip mt-4"
												onClick={clearFilters}
											>
												Limpar filtros
											</button>
										</div>
									)}

								{loading && feedList.length > 0 && (
									<div className="pulso-loadmore">
										<span className="pulso-dots" aria-hidden>
											<i />
											<i />
											<i />
										</span>
										Carregando mais matérias
									</div>
								)}
								{hasMore && searchResults === null && (
									<div ref={feedEnd} className="pulso-sentinel" aria-hidden />
								)}
								{!hasMore && feedList.length > 0 && searchResults === null && (
									<p className="pulso-loadmore">Você chegou ao fim</p>
								)}
							</>
						)}

						{activeView === "words" && (
							<WordsView
								onSearch={handleSearch}
								onOpenArticle={openArticle}
								articles={articles}
							/>
						)}

						{activeView === "bookmarks" &&
							(bookmarks.length === 0 ? (
								<EmptyState
									icon={<Bookmark />}
									title="Nada salvo ainda"
									text="Toque no marcador de um card, ou aperte S no feed."
								/>
							) : (
								<ArticleShelf
									ids={bookmarks}
									loaded={translated}
									onSummarize={handleSummarize}
								/>
							))}

						{activeView === "readlater" &&
							(controls.readLater.length === 0 ? (
								<EmptyState
									icon={<Clock />}
									title="Nada para ler depois"
									text="Toque no relógio de um card para guardar a matéria."
								/>
							) : (
								<ArticleShelf
									ids={controls.readLater}
									loaded={translated}
									onSummarize={handleSummarize}
								/>
							))}

						{activeView === "history" &&
							(readHistory.length === 0 ? (
								<EmptyState
									icon={<History />}
									title="Nenhuma matéria lida ainda"
									text="As matérias que você abrir aparecem aqui."
								/>
							) : (
								<ul className="grid max-w-3xl gap-2">
									{readHistory.map((h, i) => (
										<li
											key={h.id}
											className="pulso-history-item"
											style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
										>
											<button
												type="button"
												onClick={() => openArticle(h.id, h.title)}
												className="pulso-panel w-full px-4 py-3 text-left transition-colors hover:border-accent-primary/40"
											>
												<p className="line-clamp-1 font-display text-base font-semibold">
													{h.title}
												</p>
												<p className="mt-1 text-[13px] tabular-nums text-text-secondary">
													{new Date(h.readAt).toLocaleString("pt-BR", {
														day: "2-digit",
														month: "2-digit",
														hour: "2-digit",
														minute: "2-digit",
													})}
												</p>
											</button>
										</li>
									))}
								</ul>
							))}

						{activeView === "stories" && (
							<>
								<CategoryTabs
									activeCategory={activeCategory}
									onCategoryChange={setActiveCategory}
								/>
								<div className="pulso-story-grid">
									{storiesLoading
										? Array.from({ length: 6 }).map((_, i) => (
												<SkeletonCard key={i} />
											))
										: stories.map((story, i) => (
												<div
													key={story.id}
													style={{
														animationDelay: `${Math.min(i, 12) * 50}ms`,
													}}
												>
													<StoryCard
														story={story}
														selected={selectedStoryId === story.id}
														onClick={() =>
															setSelectedStoryId(
																story.id === selectedStoryId ? null : story.id,
															)
														}
													/>
												</div>
											))}
								</div>
								{!storiesLoading && stories.length === 0 && (
									<EmptyState
										icon={<Activity />}
										title={
											storiesError
												? "As histórias não carregaram"
												: "Nenhuma história detectada ainda"
										}
										text={
											storiesError
												? "Verifique a conexão e tente de novo."
												: "Aguarde a próxima ingestão."
										}
									/>
								)}
							</>
						)}

						{activeView === "graph" && (
							<div className="space-y-4">
								<CategoryTabs
									activeCategory={activeCategory}
									onCategoryChange={setActiveCategory}
								/>
								{graphLoading ? (
									<div className="flex h-96 items-center justify-center gap-3 text-text-secondary">
										<span className="pulso-dots" aria-hidden>
											<i />
											<i />
											<i />
										</span>
										Carregando grafo
									</div>
								) : (
									graph && (
										<div className="pulso-panel overflow-hidden p-2">
											<Suspense fallback={<div className="pulso-graph-slot" />}>
												<CorrelationGraph
													nodes={graph.nodes}
													edges={graph.edges}
													stories={graph.stories}
													height={560}
													onNodeClick={(n) => openArticle(n.id, n.title)}
												/>
											</Suspense>
										</div>
									)
								)}
								{graphError && !graphLoading && (
									<EmptyState
										icon={<Activity />}
										title="O grafo não carregou"
										text="Verifique a conexão e tente de novo."
									/>
								)}
								<p className="text-center text-xs text-text-secondary">
									Cada ponto é um artigo. Linhas = correlação semântica. Clique
									para abrir.
								</p>
							</div>
						)}

						{activeView === "intelligence" && (
							<IntelligencePanel
								stories={stories}
								loading={storiesLoading}
								error={storiesError}
								onStoryClick={(s) => {
									setSelectedStoryId(s.id);
									go("stories");
								}}
							/>
						)}

						{activeView === "status" && (
							<div className="space-y-6">
								<StatusPanel />
								<section className="pulso-panel flex flex-wrap items-center gap-2 p-4">
									<span className="pulso-eyebrow mr-2">Exportar</span>
									{EXPORTS.map(([label, href]) => (
										<a
											key={label}
											className="pulso-chip"
											href={
												filters.scope === "ai" && label !== "OPML"
													? `${href}?scope=ai`
													: href
											}
											target="_blank"
											rel="noreferrer"
										>
											{label}
										</a>
									))}
									<a
										className="pulso-chip"
										href="https://juninmd.github.io/fast-news/"
										target="_blank"
										rel="noreferrer"
									>
										Jornal O Fio ↗
									</a>
								</section>
							</div>
						)}
					</ErrorBoundary>
				</main>
			</div>

			<FilterDrawer
				open={drawerOpen}
				filters={filters}
				onChange={setFilters}
				onClose={() => setDrawerOpen(false)}
				// One category for the tabs and the drawer, so neither overrides the other.
				sidebarFilters={{
					company,
					category: activeCategory === "Todas" ? undefined : activeCategory,
				}}
				onSidebarFilters={(f) => {
					setCompany(f.company);
					setActiveCategory(f.category ?? "Todas");
				}}
				onTopic={handleSearch}
			/>

			<CommandPalette
				open={paletteOpen}
				initialQuery={paletteQuery}
				onClose={() => setPaletteOpen(false)}
				onSearch={handleSearch}
				onOpenArticle={(id, title) => openArticle(id, title)}
				recentSearches={recentSearches}
				trending={(trends?.terms ?? []).map((t) => t.term)}
				articles={articles}
				commands={commands}
			/>

			{selectedArticleId && (
				// The reader is a lazy chunk: a failed download must not take the app down.
				<ErrorBoundary
					fallback={() => null}
					onError={() => {
						notify("O leitor não abriu. Verifique a conexão e recarregue.");
						closeArticle();
					}}
				>
					<Suspense fallback={null}>
						<ArticleModal
							articleId={selectedArticleId}
							onClose={closeArticle}
							analyze={analyzeId === selectedArticleId}
						/>
					</Suspense>
				</ErrorBoundary>
			)}

			{storyDetail && !detailLoading && (
				<StoryDetailModal
					detail={storyDetail}
					onClose={() => setSelectedStoryId(null)}
				/>
			)}
		</div>
	);
}

export default App;

function toCardArticle(article: {
	id: string;
	title: string;
	content?: string;
	summary?: string;
	url: string;
	source: string;
	category: string;
	company?: string;
	published_at?: string;
	publishedAt?: string;
	image_url?: string;
	imageUrl?: string;
	video_url?: string | null;
	source_count?: number;
	also_in?: CoverageLink[];
}) {
	return {
		id: article.id,
		title: article.title,
		excerpt: article.summary ?? article.content?.slice(0, 220),
		url: article.url,
		source: article.source,
		category: article.category,
		company: article.company,
		publishedAt:
			article.published_at ?? article.publishedAt ?? new Date().toISOString(),
		imageUrl: article.image_url ?? article.imageUrl,
		videoUrl: article.video_url ?? undefined,
		sourceCount: article.source_count,
		alsoIn: article.also_in,
	};
}

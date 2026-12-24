import {
	AArrowDown,
	AArrowUp,
	AlertTriangle,
	Bookmark,
	BookOpen,
	CheckCircle2,
	Clock,
	Copy,
	ExternalLink,
	Focus,
	MessageSquare,
	Search,
	Square,
	User,
	Volume2,
	X,
} from "lucide-react";
import {
	Fragment,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useBookmarks } from "../../hooks/useBookmarks";
import { useFocusTrap } from "../../hooks/useFocusTrap";
import { useReadAloud } from "../../hooks/useReadAloud";
import { useReadingHistory } from "../../hooks/useReadingHistory";
import { useTextScale } from "../../hooks/useTextScale";
import { findMatches, splitMatches } from "../../lib/articleFind";
import { readingMinutes, remainingLabel } from "../../lib/readingTime";
import { ArticleFindBar } from "./ArticleFindBar";
import { ArticleVideo } from "./ArticleVideo";
import { CoverImage } from "./CoverImage";
import { CredibilityNote } from "./CredibilityNote";
import { type GalleryImage, ImageGallery } from "./ImageGallery";

interface Article {
	id: string;
	title: string;
	summary: string;
	content: string;
	url: string;
	source: string;
	category: string;
	company: string | null;
	published_at: string | null;
	image_url: string | null;
	video_url?: string | null;
	author?: string | null;
	tags?: string[] | null;
	comments_url?: string | null;
	word_count?: number | null;
	media?: Array<{
		type: "image" | "video";
		url: string;
		alt?: string;
		credit?: string;
	}> | null;
}

interface RelatedArticle {
	id: string;
	title: string;
	source: string;
	url: string;
}

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function galleryImages(article: Article): GalleryImage[] {
	return (article.media ?? [])
		.filter((m) => m.type === "image")
		.map(({ url, alt, credit }) => ({ url, alt, credit }));
}

function formatDate(dateStr: string): string {
	return new Date(dateStr).toLocaleString("pt-BR", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "America/Sao_Paulo",
	});
}

interface ArticleModalProps {
	articleId: string | null;
	onClose: () => void;
	/** Run the credibility analysis while the reader reads. */
	analyze?: boolean;
}

export function ArticleModal({
	articleId,
	onClose,
	analyze = false,
}: ArticleModalProps) {
	const [article, setArticle] = useState<Article | null>(null);
	const [related, setRelated] = useState<RelatedArticle[]>([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<"missing" | "failed" | null>(null);
	const [progress, setProgress] = useState(0);
	const [focusMode, setFocusMode] = useState(false);
	const scrollRef = useRef<HTMLDivElement>(null);
	const dialogRef = useRef<HTMLDivElement>(null);
	const trapFocus = useFocusTrap(dialogRef);
	const { markRead } = useReadingHistory();
	const { toggle, isBookmarked } = useBookmarks();
	const { scale, increase, decrease, canDecrease, canIncrease } =
		useTextScale();
	const {
		supported: canListen,
		speaking,
		toggle: toggleSpeech,
		stop: stopSpeech,
	} = useReadAloud();
	const [copied, setCopied] = useState(false);
	const [findOpen, setFindOpen] = useState(false);
	const [findQuery, setFindQuery] = useState("");
	const [findIndex, setFindIndex] = useState(0);
	const saved = !!articleId && isBookmarked(articleId);
	const totalMinutes = article
		? readingMinutes({
				wordCount: article.word_count,
				text: article.content || article.summary,
			})
		: 0;
	const baseRem = focusMode ? 1 : 0.875;
	const contentFontSize = `${Number(((baseRem * scale) / 100).toFixed(6))}rem`;
	const contentText = article?.content || article?.summary || "";
	const matches = useMemo(
		() => (findOpen ? findMatches(contentText, findQuery) : []),
		[findOpen, contentText, findQuery],
	);
	const activeMatch =
		matches.length === 0
			? -1
			: ((findIndex % matches.length) + matches.length) % matches.length;

	useEffect(() => {
		if (!copied) return;
		const t = setTimeout(() => setCopied(false), 2000);
		return () => clearTimeout(t);
	}, [copied]);

	useEffect(() => {
		if (!findOpen || activeMatch < 0) return;
		const mark = scrollRef.current?.querySelector<HTMLElement>(
			`mark[data-match-index="${activeMatch}"]`,
		);
		mark?.scrollIntoView?.({ block: "center", behavior: "smooth" });
	}, [findOpen, activeMatch]);

	useEffect(() => {
		setFindOpen(false);
		setFindQuery("");
		setFindIndex(0);
		if (!articleId) {
			setArticle(null);
			setRelated([]);
			setProgress(0);
			return;
		}
		setLoading(true);
		setError(null);
		setArticle(null);
		setRelated([]);
		setProgress(0);

		// Aborting on change/unmount keeps a slow response for article A from
		// overwriting article B after the reader switched.
		const ctrl = new AbortController();
		const { signal } = ctrl;

		fetch(`/api/news/${articleId}`, { signal })
			.then((r) => {
				if (r.status === 404) {
					setError("missing");
					return null;
				}
				if (!r.ok) throw new Error(`HTTP ${r.status}`);
				return r.json();
			})
			.then((d) => {
				setArticle(d);
				setLoading(false);
			})
			.catch(() => {
				if (signal.aborted) return;
				setError("failed");
				setLoading(false);
			});

		fetch(`/api/news/${articleId}/related`, { signal })
			.then((r) => r.json())
			.then((d) => setRelated((d.data ?? []).slice(0, 4)))
			.catch(() => {
				// related articles are optional; ignore fetch failures
			});

		return () => ctrl.abort();
	}, [articleId]);

	// Track reading progress
	const handleScroll = useCallback(() => {
		const el = scrollRef.current;
		if (!el) return;
		const pct = el.scrollTop / (el.scrollHeight - el.clientHeight);
		setProgress(Math.min(100, Math.round(pct * 100)));
	}, []);

	// Mark read when 80% scrolled
	useEffect(() => {
		if (progress >= 80 && article) markRead(article.id, article.title);
	}, [progress, article, markRead]);

	useEffect(() => {
		if (!articleId) return;
		const handler = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f" && article) {
				e.preventDefault();
				setFindOpen(true);
				return;
			}
			if (e.key === "Escape") {
				if (findOpen) setFindOpen(false);
				else onClose();
			}
		};
		window.addEventListener("keydown", handler);
		return () => window.removeEventListener("keydown", handler);
	}, [articleId, onClose, findOpen, article]);

	// Switching articles or closing the reader stops the spoken text.
	const spokenArticle = useRef(articleId);
	useEffect(() => {
		if (spokenArticle.current === articleId) return;
		spokenArticle.current = articleId;
		stopSpeech();
	}, [articleId, stopSpeech]);

	// Move focus into the dialog and give it back to the opener on close.
	useEffect(() => {
		if (!articleId) return;
		const opener = document.activeElement as HTMLElement | null;
		dialogRef.current?.focus();
		return () => opener?.focus?.();
	}, [articleId]);

	if (!articleId) return null;

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center p-4">
			<div
				className={`absolute inset-0 backdrop-blur-sm transition-colors duration-300 ${focusMode ? "bg-black/90" : "bg-bg-primary/80"}`}
				onClick={onClose}
			/>

			<div
				ref={dialogRef}
				onKeyDown={trapFocus}
				role="dialog"
				aria-modal="true"
				aria-label={article?.title ?? "Artigo"}
				tabIndex={-1}
				className={`pulso-reader outline-none relative w-full flex flex-col bg-bg-secondary border border-border-subtle rounded-2xl shadow-2xl overflow-hidden transition-all duration-300 ${focusMode ? "max-w-2xl max-h-[95vh]" : "max-w-2xl max-h-[90vh]"}`}
			>
				{/* Reading progress bar */}
				<div className="absolute top-0 left-0 right-0 h-0.5 bg-bg-tertiary z-10">
					<div
						className="h-full bg-gradient-to-r from-accent-primary to-accent-secondary transition-all duration-150"
						style={{ width: `${progress}%` }}
					/>
				</div>

				{/* Header */}
				<div
					className={`flex items-center justify-between px-5 py-3.5 border-b border-border-subtle flex-shrink-0 ${focusMode ? "bg-bg-secondary/95" : ""}`}
				>
					<div className="flex items-center gap-3">
						<span className="text-xs text-text-secondary font-mono">
							{loading ? "Carregando..." : (article?.category ?? "")}
						</span>
						{!loading && article && (
							<span className="text-xs text-text-secondary font-numbers tabular-nums">
								{progress > 0 && `${progress}% · `}
								{remainingLabel(totalMinutes, progress)}
							</span>
						)}
					</div>
					<div className="flex items-center gap-1">
						<div
							role="group"
							aria-label={`Tamanho do texto: ${scale}%`}
							className="flex items-center gap-0.5"
						>
							<button
								type="button"
								onClick={decrease}
								disabled={!canDecrease}
								aria-label="Diminuir tamanho do texto"
								title="Diminuir texto"
								className="p-1.5 rounded-lg transition-colors hover:bg-bg-tertiary text-text-secondary disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent"
							>
								<AArrowDown className="w-4 h-4" />
							</button>
							<span
								className="hidden md:inline w-9 text-center text-[11px] tabular-nums text-text-secondary"
								aria-hidden
							>
								{scale}%
							</span>
							<button
								type="button"
								onClick={increase}
								disabled={!canIncrease}
								aria-label="Aumentar tamanho do texto"
								title="Aumentar texto"
								className="p-1.5 rounded-lg transition-colors hover:bg-bg-tertiary text-text-secondary disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent"
							>
								<AArrowUp className="w-4 h-4" />
							</button>
							<span className="sr-only" aria-live="polite">
								Texto em {scale}%
							</span>
						</div>
						<button
							type="button"
							onClick={() => toggle(articleId)}
							aria-pressed={saved}
							aria-label={saved ? "Remover dos salvos" : "Salvar"}
							title={saved ? "Remover dos salvos" : "Salvar"}
							className={`p-1.5 rounded-lg transition-colors hover:bg-bg-tertiary ${saved ? "text-accent-primary" : "text-text-secondary"}`}
						>
							<Bookmark className={`w-4 h-4 ${saved ? "fill-current" : ""}`} />
						</button>
						{article && (
							<button
								type="button"
								onClick={() => {
									navigator.clipboard
										?.writeText(article.url)
										.then(() => setCopied(true))
										.catch(() => {
											// clipboard refused: the link is still in the footer
										});
								}}
								aria-label={copied ? "Link copiado" : "Copiar link"}
								title={copied ? "Link copiado" : "Copiar link"}
								className="p-1.5 rounded-lg hover:bg-bg-tertiary text-text-secondary transition-colors"
							>
								{copied ? (
									<CheckCircle2 className="w-4 h-4 text-tone-ok" />
								) : (
									<Copy className="w-4 h-4" />
								)}
							</button>
						)}
						<button
							type="button"
							onClick={() => setFindOpen((o) => !o)}
							aria-pressed={findOpen}
							aria-label="Buscar no texto"
							title="Buscar no texto (Ctrl+F)"
							className={`p-1.5 rounded-lg transition-colors ${findOpen ? "bg-accent-primary/20 text-accent-primary" : "hover:bg-bg-tertiary text-text-secondary"}`}
						>
							<Search className="w-4 h-4" />
						</button>
						{canListen && article && (
							<button
								type="button"
								onClick={() =>
									toggleSpeech({
										title: article.title,
										summary: article.summary,
										content: article.content,
									})
								}
								aria-pressed={speaking}
								aria-label={speaking ? "Parar leitura" : "Ouvir matéria"}
								title={speaking ? "Parar leitura" : "Ouvir matéria"}
								className={`p-1.5 rounded-lg transition-colors ${
									speaking
										? "bg-accent-primary/20 text-accent-primary"
										: "hover:bg-bg-tertiary text-text-secondary"
								}`}
							>
								{speaking ? (
									<Square className="w-4 h-4 fill-current" />
								) : (
									<Volume2 className="w-4 h-4" />
								)}
							</button>
						)}
						<button
							type="button"
							onClick={() => setFocusMode((f) => !f)}
							aria-pressed={focusMode}
							aria-label="Modo foco"
							className={`p-1.5 rounded-lg transition-colors ${focusMode ? "bg-accent-primary/20 text-accent-primary" : "hover:bg-bg-tertiary text-text-secondary"}`}
							title={focusMode ? "Sair do modo foco" : "Modo foco"}
						>
							<Focus className="w-4 h-4" />
						</button>
						<button
							type="button"
							onClick={onClose}
							aria-label="Fechar"
							className="p-1.5 rounded-lg hover:bg-bg-tertiary text-text-secondary transition-colors"
						>
							<X className="w-4 h-4" />
						</button>
					</div>
				</div>

				{findOpen && (
					<ArticleFindBar
						query={findQuery}
						total={matches.length}
						active={activeMatch}
						onQueryChange={(value) => {
							setFindQuery(value);
							setFindIndex(0);
						}}
						onPrev={() =>
							setFindIndex((i) =>
								matches.length === 0
									? 0
									: (i - 1 + matches.length) % matches.length,
							)
						}
						onNext={() =>
							setFindIndex((i) =>
								matches.length === 0 ? 0 : (i + 1) % matches.length,
							)
						}
						onClose={() => setFindOpen(false)}
					/>
				)}

				{/* Body */}
				<div
					ref={scrollRef}
					onScroll={handleScroll}
					className="overflow-y-auto flex-1"
				>
					{loading && (
						<div className="p-6 space-y-4 animate-pulse">
							<div className="h-52 bg-bg-tertiary rounded-xl" />
							<div className="h-7 bg-bg-tertiary rounded w-3/4" />
							<div className="h-4 bg-bg-tertiary rounded" />
							<div className="h-4 bg-bg-tertiary rounded w-5/6" />
							<div className="h-4 bg-bg-tertiary rounded w-4/5" />
						</div>
					)}

					{error && (
						<div className="p-12 text-center text-text-secondary">
							<AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-50" />
							<p>
								{error === "missing"
									? "Artigo não encontrado."
									: "Não foi possível carregar o artigo. Verifique a conexão."}
							</p>
						</div>
					)}

					{article && (
						<>
							{article.video_url && !focusMode ? (
								<ArticleVideo
									url={article.video_url}
									title={article.title}
									poster={article.image_url}
									fallbackUrl={article.url}
								/>
							) : (
								article.image_url &&
								!focusMode && (
									<CoverImage
										key={article.id}
										src={article.image_url}
										source={article.source}
										category={article.category}
										eager
										framed={false}
										className="h-52 w-full flex-shrink-0"
									/>
								)
							)}

							<ImageGallery
								images={galleryImages(article)}
								title={article.title}
								hidden={focusMode}
							/>

							<div className={`p-6 ${focusMode ? "py-8" : ""}`}>
								<h2
									className={`font-display font-bold text-text-primary leading-tight mb-4 ${focusMode ? "text-2xl" : "text-xl"}`}
								>
									{article.title}
								</h2>

								{/* Meta */}
								<div className="flex flex-wrap items-center gap-3 mb-4 text-xs text-text-secondary">
									<span className="font-mono font-medium text-text-primary">
										{article.source}
									</span>
									{article.company && article.company !== article.source && (
										<span>· {article.company}</span>
									)}
									{article.author && (
										<span className="flex items-center gap-1">
											<User className="w-3 h-3" />
											{article.author}
										</span>
									)}
									{article.published_at && (
										<span className="flex items-center gap-1">
											<Clock className="w-3 h-3" />
											{formatDate(article.published_at)}
										</span>
									)}
									<span
										className="flex items-center gap-1 text-text-secondary"
										title="Tempo estimado de leitura"
									>
										<BookOpen className="w-3 h-3" />~{totalMinutes} min
									</span>
									{article.comments_url && (
										<a
											href={article.comments_url}
											target="_blank"
											rel="noopener noreferrer"
											className="flex items-center gap-1 hover:text-accent-primary transition-colors"
										>
											<MessageSquare className="w-3 h-3" />
											Discussão
										</a>
									)}
								</div>

								{article.tags && article.tags.length > 0 && (
									<ul className="flex flex-wrap gap-1.5 mb-4" aria-label="Tags">
										{article.tags.map((tag) => (
											<li
												key={tag}
												className="px-2 py-0.5 rounded-full border border-border-subtle font-mono text-xs text-text-secondary"
											>
												{tag}
											</li>
										))}
									</ul>
								)}

								{/* Hidden, not removed: focus mode must not lose the analysis.
								    Synthetic pages (X trends) have no row to analyze. */}
								{UUID.test(article.id) && (
									<div hidden={focusMode}>
										<CredibilityNote
											key={article.id}
											articleId={article.id}
											auto={analyze}
										/>
									</div>
								)}

								{/* Content */}
								<div
									data-reader-content
									style={{ fontSize: contentFontSize }}
									className={`text-text-secondary leading-relaxed whitespace-pre-line ${focusMode ? "text-base" : "text-sm"}`}
								>
									{findOpen && matches.length > 0
										? splitMatches(contentText, matches).map((part, i) =>
												part.match === null ? (
													<Fragment key={i}>{part.text}</Fragment>
												) : (
													<mark
														key={i}
														data-match-index={part.match}
														className={
															part.match === activeMatch
																? "rounded-sm bg-accent-primary px-0.5 text-bg-primary"
																: "rounded-sm bg-accent-primary/25 px-0.5 text-text-primary"
														}
													>
														{part.text}
													</mark>
												),
											)
										: contentText}
								</div>

								{/* Related */}
								{related.length > 0 && (
									<div className="mt-6 pt-4 border-t border-border-subtle">
										<p className="text-xs text-text-secondary mb-3">
											Relacionadas
										</p>
										<ul className="space-y-2">
											{related.map((r) => (
												<li key={r.id}>
													<a
														href={r.url}
														target="_blank"
														rel="noopener noreferrer"
														className="text-sm text-text-secondary hover:text-accent-primary transition-colors line-clamp-1"
													>
														{r.title}{" "}
														<span className="text-xs opacity-60">
															— {r.source}
														</span>
													</a>
												</li>
											))}
										</ul>
									</div>
								)}
							</div>
						</>
					)}
				</div>

				{/* Footer */}
				{article && (
					<div className="p-4 border-t border-border-subtle flex-shrink-0">
						<a
							href={article.url}
							target="_blank"
							rel="noopener noreferrer"
							className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-accent-primary/10 hover:bg-accent-primary/20 text-accent-primary font-medium text-sm transition-colors"
						>
							<ExternalLink className="w-4 h-4" />
							Ler reportagem completa
						</a>
					</div>
				)}
			</div>
		</div>
	);
}

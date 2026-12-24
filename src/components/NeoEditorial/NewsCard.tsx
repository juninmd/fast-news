import {
	Bookmark,
	BookOpen,
	CheckCircle2,
	Clock,
	Copy,
	ExternalLink,
	MoreHorizontal,
	Send,
	Sparkles,
	ThumbsDown,
	ThumbsUp,
} from "lucide-react";
import { memo, useEffect, useState } from "react";
import { useBookmarks } from "../../hooks/useBookmarks";
import type { CoverageLink } from "../../hooks/useNews";
import { useReaderControls } from "../../hooks/useReaderControls";
import { useReadingHistory } from "../../hooks/useReadingHistory";
import { readingMinutes } from "../../lib/readingTime";
import { sendArticleToTelegram } from "../../services/telegramService";
import { CardReaderMenu } from "./CardReaderMenu";
import { CoverImage } from "./CoverImage";
import { Highlight } from "./Highlight";
import { SourceStack } from "./SourceStack";

interface NewsCardProps {
	id: string;
	title: string;
	excerpt?: string;
	url: string;
	source: string;
	category: string;
	company?: string;
	publishedAt: Date | string;
	imageUrl?: string;
	/** Video of the article (YouTube/Vimeo/file); the cover gets a play badge. */
	videoUrl?: string;
	/** Source word count, used for the estimated reading time. */
	wordCount?: number;
	sourceCount?: number;
	alsoIn?: CoverageLink[];
	variant?: "compact" | "standard" | "featured";
	/** Search terms to light up in the title and excerpt. */
	highlight?: string;
	onBookmark?: (id: string) => void;
	onShare?: (id: string) => void;
	onSummarize?: (id: string) => void;
}

function formatDate(date: Date | string): string {
	const now = new Date();
	const d = new Date(date);
	const diff = now.getTime() - d.getTime();
	if (diff < 0) return d.toLocaleDateString("pt-BR");
	const hours = Math.floor(diff / 3_600_000);
	if (hours < 1) return `${Math.max(1, Math.floor(diff / 60_000))}min`;
	if (hours < 24) return `${hours}h`;
	const days = Math.floor(hours / 24);
	if (days < 7) return `${days}d`;
	return d.toLocaleDateString("pt-BR");
}

const REACTIONS_KEY = "newsai_reactions";

export function getReactions(): Record<string, "like" | "dislike"> {
	try {
		const saved: unknown = JSON.parse(
			localStorage.getItem(REACTIONS_KEY) || "{}",
		);
		// "null" or a list parses fine but then crashes on reactions[id].
		return saved && typeof saved === "object" && !Array.isArray(saved)
			? (saved as Record<string, "like" | "dislike">)
			: {};
	} catch {
		return {};
	}
}

function NewsCardView({
	id,
	title,
	excerpt,
	url,
	source,
	category,
	publishedAt,
	imageUrl,
	videoUrl,
	wordCount,
	sourceCount = 1,
	alsoIn = [],
	variant = "standard",
	highlight,
	onShare,
	onSummarize,
}: NewsCardProps) {
	const { toggle, isBookmarked } = useBookmarks();
	const { wasRead } = useReadingHistory();
	const { isReadLater, toggleReadLater } = useReaderControls();
	const [menuOpen, setMenuOpen] = useState(false);
	const bookmarked = isBookmarked(id);
	const later = isReadLater(id);
	const read = wasRead(id);
	const minutes = readingMinutes({
		wordCount,
		text: `${title} ${excerpt ?? ""}`,
	});

	const [reaction, setReaction] = useState<"like" | "dislike" | null>(() => {
		return getReactions()[id] || null;
	});
	const [sendingTelegram, setSendingTelegram] = useState(false);
	const [telegramStatus, setTelegramStatus] = useState<
		"success" | "error" | null
	>(null);
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (telegramStatus) {
			const t = setTimeout(() => setTelegramStatus(null), 3000);
			return () => clearTimeout(t);
		}
	}, [telegramStatus]);

	function handleReaction(type: "like" | "dislike") {
		const reactions = getReactions();
		if (reactions[id] === type) {
			delete reactions[id];
			setReaction(null);
		} else {
			reactions[id] = type;
			setReaction(type);
		}
		try {
			localStorage.setItem(REACTIONS_KEY, JSON.stringify(reactions));
		} catch {
			// storage blocked or full: the reaction still shows for this session
		}
	}

	async function handleSendToTelegram() {
		setSendingTelegram(true);
		try {
			await sendArticleToTelegram(id);
			setTelegramStatus("success");
		} catch {
			setTelegramStatus("error");
		} finally {
			setSendingTelegram(false);
		}
	}

	function handleCopyLink() {
		navigator.clipboard
			.writeText(url)
			.then(() => {
				setCopied(true);
				setTimeout(() => setCopied(false), 2000);
			})
			.catch(() => {
				// clipboard refused (insecure context or denied permission)
			});
	}

	const featured = variant === "featured";
	const wide = variant === "compact";
	const [pop, setPop] = useState<string | null>(null);
	const flash = (key: string) => {
		setPop(key);
		setTimeout(() => setPop(null), 450);
	};

	return (
		<article
			data-card={id}
			data-read={read}
			className={`pulso-card group ${featured ? "pulso-card--featured" : ""} ${wide ? "pulso-card--wide" : ""}`}
		>
			<button
				type="button"
				tabIndex={-1}
				aria-hidden
				onClick={() => onSummarize?.(id)}
				className="pulso-card-cover block w-full text-left"
			>
				<CoverImage
					src={imageUrl}
					source={source}
					category={category}
					video={!!videoUrl}
					eager={featured}
					framed={false}
					className="aspect-[16/9] w-full"
				/>
			</button>

			<div className="flex flex-1 flex-col gap-2 px-4 pt-3 pb-3">
				<div className="flex items-center gap-1.5 text-[13px] text-text-secondary">
					<span className="truncate font-semibold text-accent-primary">
						{category}
					</span>
					<span className="text-faint">·</span>
					<span className="truncate">{source}</span>
					<span className="text-faint">·</span>
					<span className="shrink-0 tabular-nums">
						{formatDate(publishedAt)}
					</span>
					{read && (
						<CheckCircle2
							className="h-3 w-3 shrink-0 text-text-secondary/60"
							aria-label="Lida"
						/>
					)}
				</div>

				<h3
					className={`font-display leading-[1.12] tracking-tight text-text-primary ${
						featured
							? "line-clamp-3 text-2xl font-extrabold"
							: "line-clamp-3 text-lg font-semibold"
					}`}
				>
					<button
						type="button"
						onClick={() => onSummarize?.(id)}
						className="text-left transition-colors hover:text-accent-primary"
					>
						<Highlight text={title} query={highlight} />
					</button>
				</h3>

				{excerpt && (featured || wide) && (
					<p
						className={`text-sm leading-relaxed text-text-secondary ${featured ? "line-clamp-3" : "line-clamp-2"}`}
					>
						<Highlight text={excerpt} query={highlight} />
					</p>
				)}

				<SourceStack
					source={source}
					sourceCount={sourceCount}
					others={alsoIn}
				/>

				<p
					className="flex items-center gap-1.5 text-xs text-text-secondary tabular-nums"
					title="Tempo estimado de leitura"
				>
					<BookOpen className="h-3 w-3 shrink-0" aria-hidden />
					{minutes} min de leitura
				</p>

				<div className="pulso-card-actions mt-auto">
					<button
						type="button"
						onClick={() => {
							handleReaction("like");
							flash("like");
						}}
						data-tone={reaction === "like" ? "ok" : undefined}
						className={pop === "like" ? "pulso-pop" : undefined}
						title="Curtir"
						aria-pressed={reaction === "like"}
					>
						<ThumbsUp className="h-4 w-4" />
					</button>
					<button
						type="button"
						onClick={() => {
							handleReaction("dislike");
							flash("dislike");
						}}
						data-tone={reaction === "dislike" ? "danger" : undefined}
						className={pop === "dislike" ? "pulso-pop" : undefined}
						title="Não curtir"
						aria-pressed={reaction === "dislike"}
					>
						<ThumbsDown className="h-4 w-4" />
					</button>
					<button
						type="button"
						onClick={handleSendToTelegram}
						disabled={sendingTelegram}
						className="disabled:opacity-50"
						title="Enviar para Telegram"
					>
						<Send
							className={`h-4 w-4 ${sendingTelegram ? "animate-pulse" : ""}`}
						/>
					</button>
					{telegramStatus === "success" && (
						<span className="pulso-card-status text-tone-ok" role="status">
							Enviado
						</span>
					)}
					{telegramStatus === "error" && (
						<span className="pulso-card-status text-tone-danger" role="status">
							Falha
						</span>
					)}

					<span className="flex-1" />

					<button
						type="button"
						onClick={() => onSummarize?.(id)}
						title="Abrir artigo"
					>
						<Sparkles className="h-4 w-4" />
					</button>
					<button
						type="button"
						data-save
						onClick={() => {
							toggle(id);
							flash("save");
						}}
						data-tone={bookmarked ? "accent" : undefined}
						className={pop === "save" ? "pulso-pop" : undefined}
						title={bookmarked ? "Remover dos salvos" : "Salvar"}
					>
						<Bookmark
							className={`h-4 w-4 ${bookmarked ? "fill-current" : ""}`}
						/>
					</button>
					<button
						type="button"
						onClick={() => {
							toggleReadLater(id);
							flash("later");
						}}
						aria-pressed={later}
						data-tone={later ? "accent" : undefined}
						className={pop === "later" ? "pulso-pop" : undefined}
						title={later ? "Tirar de ler depois" : "Ler depois"}
					>
						<Clock className={`h-4 w-4 ${later ? "fill-current" : ""}`} />
					</button>
					<button type="button" onClick={handleCopyLink} title="Copiar link">
						{copied ? (
							<CheckCircle2 className="h-4 w-4 text-tone-ok" />
						) : (
							<Copy className="h-4 w-4" />
						)}
					</button>
					<a
						href={url}
						target="_blank"
						rel="noopener noreferrer"
						onClick={() => onShare?.(id)}
						title="Ler reportagem"
					>
						<ExternalLink className="h-4 w-4" />
					</a>
					<button
						type="button"
						onClick={() => setMenuOpen((o) => !o)}
						aria-expanded={menuOpen}
						title="Silenciar ou ocultar"
						aria-label="Mais ações do leitor"
					>
						<MoreHorizontal className="h-4 w-4" />
					</button>
				</div>
				{menuOpen && <CardReaderMenu source={source} category={category} />}
			</div>
		</article>
	);
}

/**
 * Memoized: the feed re-renders on every J/K cursor move, toast or palette
 * toggle, and 40+ cards re-rendering each time was the main cost.
 */
export const NewsCard = memo(NewsCardView);

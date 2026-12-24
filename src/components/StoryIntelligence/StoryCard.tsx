import type { StoryNode } from "../../hooks/useStories";
import { IMPACT_LABELS, SIGNAL_LABELS } from "./labels";

const IMPACT_COLORS: Record<string, string> = {
	critical: "border-accent-tertiary/40 text-tone-danger",
	high: "border-accent-tertiary/30 text-tone-danger/90",
	medium: "border-border-subtle text-text-secondary",
	low: "border-accent-secondary/30 text-tone-ok",
};

const SIGNAL_COLORS: Record<string, string> = {
	bullish: "text-tone-ok",
	bearish: "text-tone-danger",
	neutral: "text-text-secondary",
};

interface Props {
	story: StoryNode;
	onClick?: () => void;
	selected?: boolean;
}

export function StoryCard({ story, onClick, selected }: Props) {
	const impactClass = IMPACT_COLORS[story.impactLevel] ?? IMPACT_COLORS.medium;
	const signal = story.financialSignal;

	return (
		<article
			className={`relative border p-4 transition-colors ${
				selected
					? "border-accent-primary bg-accent-primary/5"
					: "border-border-subtle hover:border-accent-primary/40"
			}`}
		>
			<div className="mb-2 flex items-start justify-between gap-2">
				<span
					className={`border px-1.5 py-0.5 font-mono text-xs ${impactClass}`}
				>
					{IMPACT_LABELS[story.impactLevel] ?? IMPACT_LABELS["medium"]}
				</span>
				{signal && (
					<span
						className={`font-mono text-xs font-semibold ${SIGNAL_COLORS[signal]}`}
						title="Sinal para o mercado"
					>
						{SIGNAL_LABELS[signal]}
					</span>
				)}
			</div>

			<h3 className="mb-1 line-clamp-2 font-sans text-sm font-semibold text-text-primary">
				{/* Stretched over the card: all of it opens the story. */}
				<button
					type="button"
					aria-haspopup="dialog"
					onClick={onClick}
					className="cursor-pointer text-left after:absolute after:inset-0"
				>
					{story.title}
				</button>
			</h3>

			{story.summary && (
				<p className="mb-2 line-clamp-2 text-xs text-text-secondary">
					{story.summary}
				</p>
			)}

			{story.affectedAssets?.length > 0 && (
				<div className="mb-2 flex flex-wrap gap-1.5">
					{story.affectedAssets.slice(0, 4).map((asset) => (
						<span
							key={asset}
							className="border border-accent-primary/30 px-1.5 py-0.5 font-mono text-xs text-accent-primary"
						>
							{asset}
						</span>
					))}
				</div>
			)}

			<div className="flex items-center justify-between font-mono text-xs text-text-secondary">
				<span className="border border-border-subtle px-1.5 py-0.5">
					{story.category}
				</span>
				<span>
					{story.articleCount} {story.articleCount === 1 ? "artigo" : "artigos"}
				</span>
			</div>
		</article>
	);
}

import { Activity } from "lucide-react";
import type { StoryNode } from "../../hooks/useStories";
import { EmptyState } from "../NeoEditorial/EmptyState";
import { IMPACT_LABELS, SIGNAL_LABELS } from "./labels";

const SIGNAL_COLORS: Record<string, string> = {
	bullish: "text-tone-ok",
	bearish: "text-tone-danger",
	neutral: "text-text-secondary",
};

const ROW =
	"block w-full cursor-pointer p-3 text-left transition-colors hover:bg-bg-tertiary/40";

const IMPACT_BADGE: Record<string, string> = {
	critical: "border-accent-tertiary text-tone-danger",
	high: "border-accent-tertiary/70 text-tone-danger/90",
	medium: "border-border-subtle text-text-secondary",
	low: "border-accent-secondary/60 text-tone-ok",
};

interface Props {
	stories: StoryNode[];
	loading?: boolean;
	error?: Error | null;
	onStoryClick?: (story: StoryNode) => void;
}

export function IntelligencePanel({
	stories,
	loading = false,
	error = null,
	onStoryClick,
}: Props) {
	const opportunities = stories.filter(
		(s) => s.financialSignal && s.affectedAssets?.length > 0,
	);
	const critical = stories.filter(
		(s) => s.impactLevel === "critical" || s.impactLevel === "high",
	);

	return (
		<div className="space-y-4">
			{opportunities.length > 0 && (
				<section>
					<h3 className="mb-2 font-mono text-xs text-text-secondary">
						Sinais de Mercado
					</h3>
					<div className="divide-y divide-border-subtle border border-border-subtle">
						{opportunities.slice(0, 5).map((story) => {
							const signal = story.financialSignal ?? "neutral";
							return (
								<button
									type="button"
									key={story.id}
									onClick={() => onStoryClick?.(story)}
									className={ROW}
								>
									<span className="mb-1 flex items-center justify-between">
										<span
											className={`font-mono text-sm font-bold ${SIGNAL_COLORS[signal]}`}
										>
											{SIGNAL_LABELS[signal]}
										</span>
										<span className="flex flex-wrap justify-end gap-1">
											{story.affectedAssets.slice(0, 3).map((a) => (
												<span
													key={a}
													className="border border-border-subtle px-1.5 py-0.5 font-mono text-xs text-text-primary"
												>
													{a}
												</span>
											))}
										</span>
									</span>
									<span className="line-clamp-2 text-xs text-text-primary">
										{story.title}
									</span>
								</button>
							);
						})}
					</div>
				</section>
			)}

			{critical.length > 0 && (
				<section>
					<h3 className="mb-2 font-mono text-xs text-text-secondary">
						Riscos Geopolíticos
					</h3>
					<div className="divide-y divide-border-subtle border border-border-subtle">
						{critical.slice(0, 4).map((story) => (
							<button
								type="button"
								key={story.id}
								onClick={() => onStoryClick?.(story)}
								className={ROW}
							>
								<span className="mb-1 flex items-start gap-2">
									<span
										className={`border px-1.5 py-0.5 font-mono text-xs ${IMPACT_BADGE[story.impactLevel]}`}
									>
										{IMPACT_LABELS[story.impactLevel]}
									</span>
								</span>
								<span className="line-clamp-2 text-xs font-medium text-text-primary">
									{story.title}
								</span>
								{story.worldImpact && (
									<span className="mt-1 line-clamp-2 text-xs text-text-secondary">
										{story.worldImpact}
									</span>
								)}
							</button>
						))}
					</div>
				</section>
			)}

			{opportunities.length === 0 &&
				critical.length === 0 &&
				(loading ? (
					<p
						role="status"
						className="py-16 text-center text-sm text-text-secondary"
					>
						Lendo as histórias…
					</p>
				) : (
					<EmptyState
						icon={<Activity />}
						title={
							error ? "As histórias não carregaram" : "Nenhum sinal forte agora"
						}
						text={
							error
								? "Verifique a conexão e tente de novo."
								: "Aqui aparecem as histórias com impacto alto ou com efeito no mercado."
						}
					/>
				))}
		</div>
	);
}

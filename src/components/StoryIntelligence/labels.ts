/** Reader-facing names of the codes the story analysis stores. */
export const IMPACT_LABELS: Record<string, string> = {
	critical: "Impacto crítico",
	high: "Impacto alto",
	medium: "Impacto médio",
	low: "Impacto baixo",
};

export const SIGNAL_LABELS: Record<string, string> = {
	bullish: "↑ Alta",
	bearish: "↓ Baixa",
	neutral: "→ Neutro",
};

export const EVENT_LABELS: Record<string, string> = {
	new_development: "Novidade",
	escalation: "Escalada",
	contradiction: "Contradição",
	resolution: "Desfecho",
	impact_update: "Impacto",
};

export interface Category {
	/** Value the API filters by: a feed category or a theme of the taxonomy. */
	key: string;
	label: string;
}

export const ALL_CATEGORIES = "Todas";

/**
 * Every editoria the reader can pick, in newspaper order. One list for the
 * tabs, the filter drawer and the phone, so none of them hides a section.
 * Keys come from THEME_TAXONOMY (backend/src/services/themeClassification.ts),
 * minus "Geral", which is the classifier's "none of these".
 */
export const CATEGORIES: Category[] = [
	{ key: ALL_CATEGORIES, label: "Todas" },
	{ key: "Brasil", label: "Brasil" },
	{ key: "Política", label: "Política" },
	{ key: "Economia", label: "Economia" },
	{ key: "Mundo", label: "Mundo" },
	{ key: "Tecnologia", label: "Tecnologia" },
	// The classifier files AI news here; the old "IA" tab matched a single feed.
	{ key: "AI Frontier", label: "IA" },
	{ key: "Negócios", label: "Negócios" },
	{ key: "Esportes", label: "Esportes" },
	{ key: "Saúde", label: "Saúde" },
	{ key: "Ciência", label: "Ciência" },
	{ key: "Clima", label: "Clima" },
	{ key: "Entretenimento", label: "Entretenimento" },
	{ key: "Segurança", label: "Segurança" },
	{ key: "Big Techs", label: "Big Techs" },
	{ key: "Dev Tools", label: "Dev Tools" },
	{ key: "Open Source", label: "Open Source" },
	{ key: "Engenharia", label: "Engenharia" },
	{ key: "Startups", label: "Startups" },
	{ key: "Cripto", label: "Cripto" },
	{ key: "Gaming", label: "Games" },
	{ key: "Anime", label: "Anime" },
	{ key: "Educação", label: "Educação" },
	{ key: "Automóveis", label: "Automóveis" },
	{ key: "Regional", label: "Regional" },
];

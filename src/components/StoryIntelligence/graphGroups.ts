/** A family of editorias that shares one color: 25 separate hues would be unreadable. */
export interface GraphGroup {
	label: string;
	/** Validated for color blindness and contrast on each theme's surface. */
	light: string;
	dark: string;
	categories: string[];
}

/** Order and colors are fixed, so a group keeps its color whatever is on screen. */
export const GRAPH_GROUPS: GraphGroup[] = [
	{
		label: "Tecnologia",
		light: "#257de0",
		dark: "#338ced",
		categories: [
			"Tecnologia",
			"Big Techs",
			"Dev Tools",
			"Developer Tools",
			"Open Source",
			"Engenharia",
			"GitHub Trending",
		],
	},
	{
		label: "IA",
		light: "#f47230",
		dark: "#e76624",
		categories: ["AI Frontier", "IA"],
	},
	{
		label: "Ciência, saúde e clima",
		light: "#00b894",
		dark: "#00a888",
		categories: ["Ciência", "Saúde", "Clima", "Educação", "Papers"],
	},
	{
		label: "Economia e negócios",
		light: "#f2a600",
		dark: "#d28e05",
		categories: ["Economia", "Negócios", "Startups", "Cripto", "Automóveis"],
	},
	{
		label: "Cultura e esportes",
		light: "#ee7fac",
		dark: "#e24d8b",
		categories: ["Entretenimento", "Esportes", "Gaming", "Games", "Anime"],
	},
	{
		label: "Brasil e política",
		light: "#008a17",
		dark: "#0aac23",
		categories: ["Brasil", "Política", "Regional"],
	},
	{
		label: "Mundo",
		light: "#6a4ce2",
		dark: "#9887ef",
		categories: ["Mundo"],
	},
	{
		label: "Segurança",
		light: "#ec4647",
		dark: "#eb6263",
		categories: ["Segurança", "Cybersecurity"],
	},
];

export const OTHER_GROUP: GraphGroup = {
	label: "Outras",
	light: "#64748b",
	dark: "#94a3b8",
	categories: [],
};

const BY_CATEGORY = new Map(
	GRAPH_GROUPS.flatMap((g) => g.categories.map((c) => [c, g] as const)),
);

export const groupOf = (category: string): GraphGroup =>
	BY_CATEGORY.get(category) ?? OTHER_GROUP;

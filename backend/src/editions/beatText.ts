import { clipSentence } from "./text.js";

// The timeline model sometimes describes the article instead of the news:
// "O novo artigo confirma…", "A notícia evoluiu de…". That is a note to the
// editor, not something a reader should get as a fact.
const ABOUT_THE_ARTICLE = [
	/estado anterior|nova camada de informa|hist[óo]ria j[áa] conhecida/iu,
	/(?:^|[.!?]\s+)(?:o |este |esse |um )?(?:novo )?artigo(?![\p{L}\p{N}])(?!\s+\d)/iu,
	/^(?:adiciona|acrescenta|complementa|atualiza|traz|detalha|consolida)(?![\p{L}\p{N}])/iu,
	/(?:novo|este|esse|deste|desse|neste|nesse) artigo(?!\s+\d)|artigos? (?:anterior|original)/iu,
	/(?:not[íi]cia|hist[óo]ria|mat[ée]ria|reportagem|manchete|cobertura) (?:anterior|atual|atualizada|evoluiu)(?![\p{L}\p{N}])/iu,
	/(?:evolu[çc][ãa]o|contexto|desdobramento) da (?:not[íi]cia|hist[óo]ria)(?! d[aeo]s? )|em rela[çc][ãa]o [àa] (?:hist[óo]ria|not[íi]cia)(?! d[aeo]s? )/iu,
	/primeir[ao] (?:not[íi]cia|artigo|relato|registro)(?: [\p{L}]+)? (?:da|desta|dessa) hist[óo]ria(?! d[aeo]s? )|n[ãa]o h[áa] mudan[çc]as? (?:anterior|registrad|significativ|relevante|factua)/iu,
	/^(?:inclus[ãa]o|adi[çc][ãa]o|transi[çc][ãa]o) (?:de|do|da|dos|das) (?:nov[oa]s? )?(?:dado|detalh|informa|contexto|men[çc]|declara|n[úu]mero|cita[çc]|refer[êe]nc|foco|tema|elemento|caso|coment[áa]rio|perspectiva|vers[ãa]o|uma? )/iu,
	/^(?:detalhamento|foco (?:em|no|na|nos|nas|mud|pass))(?![\p{L}\p{N}])|mudan[çc]a d[eo] (?:foco|tema|localidade|munic[íi]pio|t[íi]tulo)|(?:foco|narrativa) (?:anterior|muda|mudou|migrou|evoluiu)/iu,
	/^an[áa]lise (?:de contexto|contextual|comparativa|d[aeo]s?(?: evolu[çc][ãa]o)?(?: d[ae])?(?: novo)? (?:arti[gv]o|not[íi]cia|hist[óo]ria))/iu,
	/not[íi]cias? em evolu[çc][ãa]o|^(?:a |esta |essa )?nova (?:informa[çc][ãa]o|atualiza[çc][ãa]o|publica[çc][ãa]o) (?:adiciona|acrescenta|confirma|detalha|traz|inclui|informa|complementa|aprofunda)/iu,
];

// Bullets and diamonds the model prefixes to a sentence.
const LEADING_MARKS = /^[\s◆◇•▪▫■□●○★☆▶►»*]+|^[-–—]+(?=\s)/u;

/** Text that talks about the article or the story's state, not the fact. */
export function isEditorNote(text: string): boolean {
	return ABOUT_THE_ARTICLE.some((re) => re.test(text));
}

// "new_cabinet_announcement", "prohibitionOfSaleBan": a label, not a sentence.
const CODE_LABEL = /^\S+$|[\p{L}]_[\p{L}]|\p{Ll}\p{Lu}\p{Ll}+\p{Lu}\p{Ll}/u;
const PORTUGUESE =
	/(?<![\p{L}\p{N}])(?:o|a|os|as|um|uma|de|do|da|dos|das|em|no|na|nos|nas|por|pelo|pela|para|com|sem|que|se|ao|aos|à|às|e|é|foi|são|após|entre|sobre|mais|contra|até|pelos|pelas|não|seu|sua|já|ser|será|tem|terá|durante|sob|cada|ou|como|quando|diz)(?![\p{L}\p{N}])/giu;
const ENGLISH =
	/(?<![\p{L}\p{N}])(?:the|of|and|to|was|were|is|are|has|have|been|from|with|by|its|this|that|after|into|on|in|at)(?![\p{L}\p{N}])/giu;
/** Vietnamese diacritics and any letter outside the Latin alphabet. */
const OTHER_LANGUAGE = /[\u1EA0-\u1EF9ăơư]|(?!\p{Script=Latin})\p{L}/iu;

/** A sentence in Portuguese; names like "The Last of Us" may be in it. */
function readsAsPortuguese(text: string): boolean {
	if (CODE_LABEL.test(text) || OTHER_LANGUAGE.test(text)) return false;
	const portuguese = (text.match(PORTUGUESE) ?? []).length;
	const english = (text.match(ENGLISH) ?? []).length;
	return portuguese > 0 && (english < 2 || portuguese > english);
}

/**
 * The model's "what changed", without its leading marks, or null when it is
 * not a sentence a reader can use: a note to the editor, a code label, or
 * another language (the article's own headline gets translated; this does not).
 */
export function readableBeat(
	whatChanged: string | null | undefined,
): string | null {
	const note = (whatChanged ?? "").replace(LEADING_MARKS, "").trim();
	return note && !isEditorNote(note) && readsAsPortuguese(note) ? note : null;
}

/**
 * The line shown for one thread event: the model's "what changed" when it
 * reads as news, else the article's own headline.
 */
export function beatText(
	whatChanged: string | null | undefined,
	headline: string,
	max = 200,
): string {
	return clipSentence(readableBeat(whatChanged) ?? headline, max);
}

// The prompt labels the story "HISTÓRIA ATUAL: …" and the model copies it,
// once per update, so the label can come back more than once.
const COPIED_LABEL = /^(?:(?:hist[óo]ria|estado) (?:atual|anterior)\s*:\s*)+/iu;

/**
 * The model's title for a story, or null when it names the analysis ("Análise
 * do Novo Artigo no Contexto da História") instead of the fact.
 */
export function readableStoryTitle(title: string): string | null {
	const clean = title.replace(COPIED_LABEL, "").trim();
	return !clean || isEditorNote(clean) || OTHER_LANGUAGE.test(clean)
		? null
		: clean;
}

const CITY_FORECAST =
	/^previs[ãa]o do tempo (?:hoje |amanh[ãa] )?(?:para|em) [^:]+\([A-Z]{2}\)/iu;
const PUZZLE_ANSWERS =
	/(?:wordle|connections|strands|hurdle|quordle).*(?<!\p{L})(?:hints?|answers?|clues?)(?!\p{L})/iu;

/**
 * Pages a site republishes for every city or every day (forecasts, puzzle
 * answers). They look alike, so they cluster, but nothing evolves between them.
 */
export function isServicePage(title: string): boolean {
	return CITY_FORECAST.test(title) || PUZZLE_ANSWERS.test(title);
}

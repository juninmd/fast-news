import { describe, expect, it } from "vitest";
import {
	beatText,
	isEditorNote,
	isServicePage,
	readableBeat,
	readableStoryTitle,
} from "./beatText.js";
import { clipSentence } from "./text.js";

describe("isEditorNote", () => {
	it.each([
		"O novo artigo confirma a retomada dos saques no domingo.",
		"Artigo traz detalhes de horário e escalações.",
		"Adiciona detalhes operacionais ao confronto já anunciado. O estado anterior descrevia o contexto.",
		"A inclusão das premiações representa uma nova camada de informação sobre o impacto.",
	])("flags a note about the article: %s", (text) => {
		expect(isEditorNote(text)).toBe(true);
	});

	it.each([
		"Senado aprova o artigo 5º da reforma por 54 votos a 12.",
		"O texto da PEC prevê mandato de cinco anos para ministros.",
		"Cruzeiro vence a final nos pênaltis e conquista o primeiro título.",
		"Atualização do boletim médico mostra melhora do presidente.",
		"Consolidação do acordo deve sair na sexta, diz ministro.",
	])("keeps real news: %s", (text) => {
		expect(isEditorNote(text)).toBe(false);
	});
});

describe("clipSentence", () => {
	it("returns text that already fits", () => {
		expect(clipSentence("Frase curta.", 200)).toBe("Frase curta.");
	});

	it("cuts at a sentence end instead of mid-sentence", () => {
		const text =
			"O Banco Central manteve a taxa Selic em 13,75% ao ano nesta quarta. A decisão foi unânime e o comitê sinalizou cautela com a inflação de serviços nos próximos meses.";
		expect(clipSentence(text, 100)).toBe(
			"O Banco Central manteve a taxa Selic em 13,75% ao ano nesta quarta.",
		);
	});

	it("falls back to a word cut with an ellipsis when no sentence ends in range", () => {
		const out = clipSentence("palavra ".repeat(40), 60);
		expect(out.endsWith("…")).toBe(true);
		expect(out.length).toBeLessThanOrEqual(60);
	});

	it("does not treat a tiny first sentence as a good cut", () => {
		const out = clipSentence(`Sim. ${"detalhe ".repeat(40)}`, 80);
		expect(out.endsWith("…")).toBe(true);
	});
});

describe("beatText", () => {
	it("strips the diamond the model prefixes", () => {
		expect(
			beatText(
				"◆ Os saques foram retomados após a reposição de US$ 6 bilhões.",
				"Binance retoma saques",
			),
		).toBe("Os saques foram retomados após a reposição de US$ 6 bilhões.");
	});

	it("uses the article headline when the note talks about the article", () => {
		expect(
			beatText(
				"O novo artigo confirma a retomada dos saques no domingo.",
				"Binance retoma saques após hack",
			),
		).toBe("Binance retoma saques após hack");
	});

	it("keeps the minus sign of a negative figure", () => {
		expect(beatText("-2,3% na produção industrial em setembro", "h")).toBe(
			"-2,3% na produção industrial em setembro",
		);
	});

	it("uses the headline when there is no note", () => {
		expect(beatText(null, "Cruzeiro é campeão")).toBe("Cruzeiro é campeão");
		expect(beatText("  ", "Cruzeiro é campeão")).toBe("Cruzeiro é campeão");
	});
});

describe("clipSentence decimals", () => {
	it("does not mistake a decimal point at the cut for a sentence end", () => {
		const text = `${"palavra ".repeat(8)}13.75 ao ano e mais texto depois`;
		const out = clipSentence(text, text.indexOf("13.") + 3);
		expect(out.endsWith("13.")).toBe(false);
		expect(out.endsWith("…")).toBe(true);
	});
});

describe("clipSentence abbreviations", () => {
	it("does not cut after Dr. or an initial", () => {
		const text = `${"Frase inicial completa sobre o caso em Brasília. "}Ele conversou com o Dr. Anthony Fauci e com Robert F. Kennedy sobre as medidas de saúde adotadas nos Estados Unidos neste ano.`;
		const out = clipSentence(text, 110);
		expect(out).not.toMatch(/(Dr|F)\.$/);
	});

	it("still cuts at a real sentence end followed by a capital", () => {
		const text = `${"O governo anunciou o pacote de medidas econômicas nesta quarta-feira em Brasília. "}Os detalhes serão divulgados na próxima semana pelo ministério.`;
		expect(clipSentence(text, 100)).toBe(
			"O governo anunciou o pacote de medidas econômicas nesta quarta-feira em Brasília.",
		);
	});
});

// Every string below was published in O Fio between October and December 2026.
describe("lines O Fio published by mistake", () => {
	it.each([
		"A notícia evoluiu de um evento sem feridos para uma confirmação oficial da prefeita, com a prefeitura comunicando o caso às autoridades.",
		"A notícia atual contradiz a anterior, que não previa a morte de Clint Eastwood.",
		"Esta é a primeira notícia da história, portanto não há mudanças anteriores registradas.",
		"Esta é a primeira notícia da história, estabelecendo o fato central.",
		"Este é o primeiro desdobramento da história, trazendo detalhes sobre a votação.",
		"Mudança de localidade (de Jardinópolis para Colômbia) e inclusão de dados detalhados de temperatura.",
		"A narrativa mudou completamente do contexto da Copa Intercontinental para o futebol inglês.",
		"A nova informação adiciona o detalhamento dos setores tributados.",
		"decision taken, record heat wave",
		"Shift from general Franca forecast to specific Cajuru forecast with added detail",
		"The previous headline was generic ('Meta Glasses Banned in the Netherlands').",
		"prohibitionOfSaleBanOrForcedClosureAndCivilOrCriminalPenaltiesAndLiability",
		"new_cabinet_announcement",
		"nada",
		"N/A",
		"새로운 장(Ch.08) 출시 및 시리즈 확장 (Volume 09 Unsupervised Learning 추가).",
	])("falls back to the headline: %s", (text) => {
		expect(readableBeat(text)).toBeNull();
		expect(beatText(text, "Manchete da fonte")).toBe("Manchete da fonte");
	});

	it.each([
		"São 10 novos ministros anunciados, elevando o total para 18 no quarto mandato do presidente Lula.",
		"Carf derruba cobrança de Cide contra Apple",
		"O The New York Times foi condenado a pagar US$ 2 milhões.",
		"O artigo 5º da reforma foi retirado do texto.",
		"O número de óbitos por mpox no Brasil aumentou de 5 para 6, com a confirmação da morte em Goiás.",
		"A UE e a OpenAI fecharam acordo sobre o ChatGPT.",
		"O iPhone 18 custa 10% a mais que a versão anterior.",
		"O GPT-6 é 40% mais rápido em relação à versão de 2025.",
		"A maior evolução da história do futebol feminino.",
		"Não há mudança no preço da gasolina, diz a Petrobras.",
		"Foco de incêndio na Amazônia indica ação intencional, diz ministro",
		"Transição energética recebe R$ 10 bilhões do BNDES.",
		"Inclusão de autistas nas escolas cresce 30% em um ano.",
		"Nova atualização do Windows 11 corrige falha de segurança.",
		"A HBO confirma a 3ª temporada de The Last of Us.",
		"Novak Đoković vence a final em Paris.",
	])("keeps the news: %s", (text) => {
		expect(readableBeat(text)).toBe(text);
	});

	it.each([
		"Análise do Novo Artigo no Contexto da História Evolutiva",
		"Análise do Artivo",
		"Análise de Contexto da Notícia",
		"História Atual: Análise do Artigo no Contexto da Notícia em Evolução",
		"So sánh Gemini Helium và Claude Sonnet 5.5 cho lập trình agent",
		"HISTÓRIA ATUAL:",
	])("rejects the story title: %s", (title) => {
		expect(readableStoryTitle(title)).toBeNull();
	});

	it("removes the prompt label the model copied, however many times", () => {
		expect(
			readableStoryTitle(
				"HISTÓRIA ATUAL: HISTÓRIA ATUAL: Dino suspende a diplomação de Deltan",
			),
		).toBe("Dino suspende a diplomação de Deltan");
	});

	it.each([
		"Análise do pedido de intervenção judicial no Corinthians",
		"Dia da Consciência Negra: conheça a história da data",
		"Hollywood dá adeus a Clint Eastwood",
	])("keeps the story title: %s", (title) => {
		expect(readableStoryTitle(title)).toBe(title);
	});

	it("tells republished service pages from news", () => {
		expect(
			isServicePage("Previsão do tempo hoje para Buritizal (SP): sol"),
		).toBe(true);
		expect(
			isServicePage("NYT Connections hints today: Meanings for each word"),
		).toBe(true);
		expect(isServicePage("Hurdle hints and answers for December 22")).toBe(
			true,
		);
		expect(
			isServicePage("Previsão do tempo para o Natal: ciclone atinge o Sul"),
		).toBe(false);
		expect(
			isServicePage("Previsão do tempo: 16 estados em alerta vermelho"),
		).toBe(false);
		expect(isServicePage("Bluetooth connections fail after update")).toBe(
			false,
		);
	});
});

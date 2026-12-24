import { query } from "../database/client.js";
import { isQuarantined } from "./sourceHealth.js";

/**
 * High-volume categories (hundreds of arXiv papers or trending repos a day).
 * Their articles skip every per-article LLM call (vector summary, theme,
 * relevance) and each feed is capped, so they feed the AI view and RSS output
 * without spending model budget.
 */
export const LLM_FREE_CATEGORIES: ReadonlySet<string> = new Set([
	"Papers",
	"GitHub Trending",
]);
export const LLM_FREE_MAX_ITEMS = 15;

export function isLlmFreeCategory(category: string): boolean {
	return LLM_FREE_CATEGORIES.has(category);
}

export const FEED_SOURCES = [
	// ── IA / PESQUISA / COMUNIDADE ────────────────────────────────────────────────────
	{
		url: "https://rss.arxiv.org/rss/cs.AI",
		category: "Papers",
		company: "arXiv cs.AI",
	},
	{
		url: "https://rss.arxiv.org/rss/cs.CL",
		category: "Papers",
		company: "arXiv cs.CL",
	},
	{
		url: "https://rss.arxiv.org/rss/cs.LG",
		category: "Papers",
		company: "arXiv cs.LG",
	},
	{
		url: "https://mshibanami.github.io/GitHubTrendingRSS/daily/all.xml",
		category: "GitHub Trending",
		company: "GitHub Trending",
	},
	{
		url: "https://huggingface.co/blog/feed.xml",
		category: "AI Frontier",
		company: "Hugging Face",
	},
	{
		url: "https://www.reddit.com/r/MachineLearning/.rss",
		category: "AI Frontier",
		company: "Reddit r/MachineLearning",
	},
	{
		url: "https://www.reddit.com/r/LocalLLaMA/.rss",
		category: "AI Frontier",
		company: "Reddit r/LocalLLaMA",
	},

	// ── EXPANSÃO CONTÍNUA ─────────────────────────────────────────────────────────────
	{
		url: "https://www.infomoney.com.br/feed/",
		category: "Negócios",
		company: "InfoMoney",
	},
	{
		url: "https://rss.nytimes.com/services/xml/rss/nyt/PersonalTech.xml",
		category: "Tecnologia",
	},
	{
		url: "https://rss.slashdot.org/Slashdot/slashdotMain",
		category: "Tecnologia",
		company: "Slashdot",
	},
	{
		url: "https://feeds.macrumors.com/MacRumors-All",
		category: "Tecnologia",
		company: "MacRumors",
	},
	{
		url: "https://wccftech.com/feed/",
		category: "Tecnologia",
		company: "Wccftech",
	},
	{
		url: "https://developer.apple.com/news/rss/news.rss",
		category: "Tecnologia",
	},
	{
		url: "https://feeds.arstechnica.com/arstechnica/index",
		category: "Tecnologia",
	},

	{
		url: "https://www.theguardian.com/us/technology/rss",
		category: "Tecnologia",
		company: "The Guardian",
	},
	{
		url: "https://rss.nytimes.com/services/xml/rss/nyt/Business.xml",
		category: "Negócios",
	},

	{
		url: "https://feeds.npr.org/1019/rss.xml",
		category: "Tecnologia",
		company: "NPR",
	},
	{
		url: "https://www.sciencenews.org/feed",
		category: "Ciência",
		company: "Science News",
	},
	{
		url: "https://spacenews.com/feed/",
		category: "Ciência",
		company: "SpaceNews",
	},
	{
		url: "https://feeds.businessinsider.com/custom/all",
		category: "Negócios",
		company: "Business Insider",
	},
	{
		url: "https://netflixtechblog.com/feed",
		category: "Tecnologia",
		company: "Netflix",
	},
	{
		url: "https://techmeme.com/feed.xml",
		category: "Tecnologia",
		company: "Techmeme",
	},
	{
		url: "https://code.visualstudio.com/feed.xml",
		category: "Developer Tools",
		company: "Microsoft",
	},
	{ url: "https://www.eff.org/rss/updates.xml", category: "Tecnologia" },
	{ url: "https://theintercept.com/feed/?lang=en", category: "Mundo" },
	{
		url: "https://www.macstories.net/feed/",
		category: "Tecnologia",
		company: "MacStories",
	},
	{
		url: "https://9to5linux.com/feed",
		category: "Tecnologia",
		company: "9to5Linux",
	},
	{
		url: "https://news.mit.edu/rss/topic/artificial-intelligence2",
		category: "AI Frontier",
		company: "MIT News",
	},
	{ url: "https://news.ycombinator.com/rss", category: "Tecnologia" },

	{ url: "https://www.hardware.com.br/feed/", category: "Tecnologia" },
	{ url: "https://www.mundoconectado.com.br/feed/", category: "Tecnologia" },
	{ url: "https://www.b9.com.br/rss/", category: "Tecnologia" },
	{
		url: "https://hacks.mozilla.org/feed/",
		category: "Tecnologia",
	},
	{
		url: "https://dev.to/feed",
		category: "Engenharia",
		company: "DEV Community",
	},
	{
		url: "https://hackaday.com/blog/feed/",
		category: "Tecnologia",
		company: "Hackaday",
	},
	{
		url: "https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml",
		category: "Tecnologia",
		company: "NYT",
	},

	{
		url: "https://www.science.org/rss/news_current.xml",
		category: "Ciência",
		company: "Science",
	},
	{
		url: "https://futurism.com/feed",
		category: "Tecnologia",
		company: "Futurism",
	},
	{
		url: "https://feeds.feedburner.com/hackaday/LgoM",
		category: "Tecnologia",
		company: "Hackaday",
	},
	{
		url: "https://feeds.feedburner.com/Mashable",
		category: "Tecnologia",
		company: "Mashable",
	},

	{
		url: "https://android-developers.googleblog.com/feeds/posts/default",
		category: "Tecnologia",
		company: "Google",
	},
	{
		url: "https://www.pcworld.com/feed",
		category: "Tecnologia",
		company: "PCWorld",
	},
	{
		url: "https://www.bloomberg.com/feeds/technology/news.rss",
		category: "Tecnologia",
		company: "Bloomberg",
	},
	{
		url: "https://feeds.arstechnica.com/arstechnica/technology-lab",
		category: "Tecnologia",
		company: "Ars Technica",
	},

	{
		url: "https://alistapart.com/main/feed/",
		category: "Tecnologia",
		company: "A List Apart",
	},
	{
		url: "https://www.themarysue.com/feed/",
		category: "Entretenimento",
		company: "The Mary Sue",
	},
	{
		url: "https://techcrunch.com/feed/",
		category: "Tecnologia",
		company: "TechCrunch",
	},

	{
		url: "https://www.mobiletime.com.br/feed/",
		category: "Tecnologia",
		company: "Mobile Time",
	},
	{
		url: "https://www.freecodecamp.org/news/rss/",
		category: "Tecnologia",
		company: "freeCodeCamp",
	},
	{
		url: "https://9to5google.com/feed/",
		category: "Tecnologia",
		company: "9to5Google",
	},
	{
		url: "https://news.mit.edu/rss/feed",
		category: "Tecnologia",
		company: "MIT News",
	},
	{
		url: "https://lobste.rs/rss",
		category: "Tecnologia",
		company: "Lobsters",
	},
	{
		url: "https://davidwalsh.name/feed",
		category: "Tecnologia",
		company: "David Walsh Blog",
	},
	{
		url: "https://feeds.folha.uol.com.br/ciencia/rss091.xml",
		category: "Ciência",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://feed.infoq.com/",
		category: "Tecnologia",
		company: "InfoQ",
	},
	{
		url: "https://rss.nytimes.com/services/xml/rss/nyt/Science.xml",
		category: "Ciência",
		company: "NYT",
	},
	{
		url: "https://blog.google/rss/",
		category: "Tecnologia",
		company: "Google",
	},
	{
		url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml",
		category: "Ciência",
		company: "BBC",
	},
	{
		url: "https://rss.nytimes.com/services/xml/rss/nyt/Space.xml",
		category: "Ciência",
		company: "NYT",
	},
	{
		url: "https://www.pushsquare.com/feeds/latest",
		category: "Gaming",
		company: "Push Square",
	},
	{
		url: "https://hnrss.org/frontpage",
		category: "Tecnologia",
		company: "Hacker News",
	},
	{
		url: "https://www.technologyreview.com/feed/",
		category: "Tecnologia",
		company: "MIT Technology Review",
	},
	{
		url: "https://www.androidpolice.com/feed/",
		category: "Tecnologia",
		company: "Android Police",
	},
	{
		url: "https://www.bgr.com/feed/",
		category: "Tecnologia",
		company: "BGR",
	},
	{
		url: "https://feeds.npr.org/1007/rss.xml",
		category: "Ciência",
		company: "NPR",
	},
	{
		url: "https://www.techrepublic.com/rssfeeds/articles/",
		category: "Tecnologia",
		company: "TechRepublic",
	},
	{
		url: "https://rss.nytimes.com/services/xml/rss/nyt/Americas.xml",
		category: "Mundo",
		company: "NYT",
	},
	{
		url: "https://g1.globo.com/rss/g1/ciencia/",
		category: "Ciência",
		company: "G1",
	},
	{
		url: "https://g1.globo.com/rss/g1/saude/",
		category: "Saúde",
		company: "G1",
	},
	{
		url: "https://g1.globo.com/rss/g1/fato-ou-fake/",
		category: "Brasil",
		company: "G1",
	},
	{
		url: "https://g1.globo.com/rss/g1/economia/agronegocios/",
		category: "Negócios",
		company: "G1",
	},
	{
		url: "https://g1.globo.com/rss/g1/meio-ambiente/",
		category: "Ciência",
		company: "G1",
	},
	{
		url: "https://g1.globo.com/rss/g1/loterias/",
		category: "Brasil",
		company: "G1",
	},
	{
		url: "https://g1.globo.com/rss/g1/trabalho-e-carreira/",
		category: "Negócios",
		company: "G1",
	},
	{
		url: "https://noticiasdatv.uol.com.br/feed",
		category: "Entretenimento",
		company: "Notícias da TV",
	},
	{
		url: "https://www.infomoney.com.br/feed/",
		category: "Negócios",
		company: "InfoMoney",
	},
	{
		url: "https://feeds.elpais.com/mrss-s/pages/ep/site/brasil.elpais.com/portada",
		category: "Mundo",
		company: "El País",
	},
	{
		url: "https://www.correiobraziliense.com.br/rss/noticia/tecnologia/rss.xml",
		category: "Tecnologia",
		company: "Correio Braziliense",
	},
	{
		url: "https://olhardigital.com.br/feed/",
		category: "Tecnologia",
		company: "Olhar Digital",
	},
	{
		url: "https://vidadestartup.org/feed/",
		category: "Startups",
		company: "Vida de Startup",
	},
	{
		url: "https://tiinside.com.br/feed/",
		category: "Tecnologia",
		company: "TI Inside",
	},
	{
		url: "https://g1.globo.com/rss/g1/brasil/",
		category: "Brasil",
		company: "G1",
	},
	{
		url: "https://www.sbtnews.com.br/rss.xml",
		category: "Brasil",
		company: "SBT News",
	},
	{
		url: "https://www.jota.info/feed",
		category: "Brasil",
		company: "JOTA",
	},
	{
		url: "https://feeds.folha.uol.com.br/emcimadahora/rss091.xml",
		category: "Brasil",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://feeds.folha.uol.com.br/ilustrada/rss091.xml",
		category: "Entretenimento",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://feeds.folha.uol.com.br/esporte/rss091.xml",
		category: "Esportes",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://feeds.folha.uol.com.br/cotidiano/rss091.xml",
		category: "Brasil",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://feeds.folha.uol.com.br/educacao/rss091.xml",
		category: "Educação",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://feeds.folha.uol.com.br/tec/rss091.xml",
		category: "Tecnologia",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://feeds.folha.uol.com.br/ambiente/rss091.xml",
		category: "Ciência",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://feeds.folha.uol.com.br/equilibrioesaude/rss091.xml",
		category: "Saúde",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://feeds.folha.uol.com.br/turismo/rss091.xml",
		category: "Geral",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://feeds.folha.uol.com.br/comida/rss091.xml",
		category: "Geral",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://rss.uol.com.br/feed/economia.xml",
		category: "Negócios",
		company: "UOL",
	},
	{
		url: "https://rss.uol.com.br/feed/tecnologia.xml",
		category: "Tecnologia",
		company: "UOL",
	},
	{
		url: "https://rss.uol.com.br/feed/carros.xml",
		category: "Automóveis",
		company: "UOL",
	},
	{
		url: "https://rss.uol.com.br/feed/jogos.xml",
		category: "Tecnologia",
		company: "UOL",
	},
	{
		url: "https://rss.uol.com.br/feed/educacao.xml",
		category: "Educação",
		company: "UOL",
	},
	// ── EXPANSÃO CONTÍNUA ─────────────────────────────────────────────────────────────
	{
		url: "https://rss.nytimes.com/services/xml/rss/nyt/Arts.xml",
		category: "Entretenimento",
		company: "The New York Times",
	},
	{
		url: "https://api.quantamagazine.org/feed/",
		category: "Ciência",
		company: "Quanta Magazine",
	},
	{
		url: "https://www.popularmechanics.com/rss/all.xml/",
		category: "Tecnologia",
		company: "Popular Mechanics",
	},
	{
		url: "https://feeds.npr.org/1004/rss.xml",
		category: "Mundo",
		company: "NPR",
	},
	{
		url: "https://g1.globo.com/rss/g1/natureza/",
		category: "Ciência",
		company: "G1",
	},
	{
		url: "https://g1.globo.com/rss/g1/pop-arte/",
		category: "Entretenimento",
		company: "G1",
	},
	{
		url: "https://g1.globo.com/rss/g1/tecnologia/",
		category: "Tecnologia",
		company: "G1",
	},
	{
		url: "https://g1.globo.com/rss/g1/carros/",
		category: "Automóveis",
		company: "G1",
	},
	{
		url: "https://jornaldebrasilia.com.br/feed/",
		category: "Brasil",
		company: "Jornal de Brasília",
	},
	{
		url: "https://www.band.uol.com.br/rss",
		category: "Geral",
		company: "Band Notícias",
	},
	{
		url: "https://jornal.usp.br/feed/",
		category: "Brasil",
		company: "Jornal da USP",
	},
	{
		url: "https://www.poder360.com.br/feed/",
		category: "Brasil",
		company: "Poder360",
	},

	// ── Esportes ─────────────────────────────────────────────────────────────
	{
		url: "https://rss.nytimes.com/services/xml/rss/nyt/Sports.xml",
		category: "Esportes",
		company: "NYT",
	},

	// ── Cripto ─────────────────────────────────────────────────────────────
	{
		url: "https://cointelegraph.com/rss",
		category: "Cripto",
		company: "Cointelegraph",
	},

	// ── AI Frontier ─────────────────────────────────────────────────────────────
	{
		// Mirror comunitário — anthropic.com não publica RSS oficial
		url: "https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_news.xml",
		category: "AI Frontier",
		company: "Anthropic",
	},
	{
		url: "https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_engineering.xml",
		category: "AI Frontier",
		company: "Anthropic",
	},
	{
		url: "https://bair.berkeley.edu/blog/feed.xml",
		category: "AI Frontier",
		company: "BAIR",
	},
	{
		url: "https://huyenchip.com/feed.xml",
		category: "AI Frontier",
		company: "Chip Huyen",
	},
	{
		url: "https://eugeneyan.com/rss/",
		category: "AI Frontier",
		company: "Eugene Yan",
	},
	{
		url: "https://research.google/blog/rss/",
		category: "AI Frontier",
		company: "Google Research",
	},
	{
		url: "https://huggingface.co/blog/feed.xml",
		category: "AI Frontier",
		company: "HuggingFace",
	},
	{
		url: "https://jack-clark.net/feed/",
		category: "AI Frontier",
		company: "Import AI",
	},
	{
		url: "https://www.interconnects.ai/feed",
		category: "AI Frontier",
		company: "Interconnects AI",
	},
	{
		url: "https://lilianweng.github.io/index.xml",
		category: "AI Frontier",
		company: "Lilian Weng",
	},
	{
		url: "https://openai.com/blog/rss.xml",
		category: "AI Frontier",
		company: "OpenAI",
	},
	{
		url: "https://sebastianraschka.com/rss_feed.xml",
		category: "AI Frontier",
		company: "Sebastian Raschka",
	},
	{
		url: "https://www.semianalysis.com/feed",
		category: "AI Frontier",
		company: "SemiAnalysis",
	},
	{
		url: "https://www.fast.ai/index.xml",
		category: "AI Frontier",
		company: "fast.ai",
	},

	// ── Anime ─────────────────────────────────────────────────────────────
	{
		url: "https://www.animenewsnetwork.com/all/rss.xml?ann-edition=br",
		category: "Anime",
		company: "ANN Brasil",
	},
	{
		url: "https://www.animenewsnetwork.com/newsroom/rss.xml",
		category: "Anime",
		company: "Anime News Network",
	},
	{
		url: "https://www.myanimelist.net/rss/news.xml",
		category: "Anime",
		company: "MyAnimeList",
	},

	// ── Big Techs ─────────────────────────────────────────────────────────────
	{
		url: "https://aws.amazon.com/blogs/aws/feed/",
		category: "Big Techs",
		company: "AWS",
	},
	{
		url: "https://aws.amazon.com/blogs/opensource/feed/",
		category: "Big Techs",
		company: "AWS",
	},
	{
		url: "https://dropbox.tech/feed",
		category: "Big Techs",
		company: "Dropbox",
	},
	{
		url: "https://github.blog/feed/",
		category: "Big Techs",
		company: "GitHub",
	},
	{
		url: "https://github.blog/engineering/feed/",
		category: "Big Techs",
		company: "GitHub",
	},
	{
		url: "https://deepmind.google/blog/rss.xml",
		category: "Big Techs",
		company: "Google",
	},
	{
		url: "https://blog.google/technology/ai/rss",
		category: "Big Techs",
		company: "Google",
	},
	{
		url: "https://developers.googleblog.com/feeds/posts/default",
		category: "Big Techs",
		company: "Google",
	},
	{
		url: "https://about.fb.com/news/rss/",
		category: "Big Techs",
		company: "Meta",
	},
	{
		url: "https://engineering.fb.com/feed/",
		category: "Big Techs",
		company: "Meta",
	},
	{
		url: "https://devblogs.microsoft.com/feed/",
		category: "Big Techs",
		company: "Microsoft",
	},
	{
		url: "https://blogs.nvidia.com/feed/",
		category: "Big Techs",
		company: "Nvidia",
	},
	{
		url: "https://developer.nvidia.com/blog/feed/",
		category: "Big Techs",
		company: "Nvidia",
	},
	{
		url: "https://slack.engineering/feed/",
		category: "Big Techs",
		company: "Slack",
	},
	{
		url: "https://engineering.atspotify.com/feed/",
		category: "Big Techs",
		company: "Spotify",
	},
	{
		url: "https://engineeringblog.yelp.com/feed.xml",
		category: "Big Techs",
		company: "Yelp",
	},

	// ── Brasil ─────────────────────────────────────────────────────────────
	{
		url: "https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml",
		category: "Brasil",
		company: "Agência Brasil",
	},
	{
		url: "https://braziljournal.com/feed/",
		category: "Brasil",
		company: "Brazil Journal",
	},
	{
		url: "https://www.cnnbrasil.com.br/feed/",
		category: "Brasil",
		company: "CNN Brasil",
	},
	{
		url: "https://www.cartacapital.com.br/feed/",
		category: "Brasil",
		company: "Carta Capital",
	},
	{
		url: "https://feeds.folha.uol.com.br/poder/rss091.xml",
		category: "Brasil",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://feeds.folha.uol.com.br/mercado/rss091.xml",
		category: "Brasil",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://www.metropoles.com/brasil/feed",
		category: "Brasil",
		company: "Metrópoles",
	},
	{
		url: "https://www.metropoles.com/negocios/feed",
		category: "Negócios",
		company: "Metrópoles",
	},

	{
		url: "https://tecnoblog.net/feed/",
		category: "Brasil",
		company: "Tecnoblog",
	},
	{
		url: "https://veja.abril.com.br/politica/feed/",
		category: "Brasil",
		company: "Veja",
	},
	{
		url: "https://veja.abril.com.br/economia/feed/",
		category: "Negócios",
		company: "Veja",
	},
	{
		url: "https://www.terra.com.br/rss/noticias",
		category: "Brasil",
		company: "Terra",
	},

	// ── Dev Tools ─────────────────────────────────────────────────────────────
	{
		url: "https://www.cncf.io/blog/feed/",
		category: "Dev Tools",
		company: "CNCF",
	},
	{
		url: "https://blog.cloudflare.com/rss/",
		category: "Dev Tools",
		company: "Cloudflare",
	},
	{ url: "https://deno.com/feed", category: "Dev Tools", company: "Deno" },
	{
		url: "https://www.digitalocean.com/community/tutorials/feed",
		category: "Dev Tools",
		company: "DigitalOcean",
	},
	{
		url: "https://www.docker.com/blog/feed/",
		category: "Dev Tools",
		company: "Docker",
	},
	{
		url: "https://fly.io/blog/feed.xml",
		category: "Dev Tools",
		company: "Fly.io",
	},
	{
		url: "https://cloudblog.withgoogle.com/rss/",
		category: "Dev Tools",
		company: "Google Cloud",
	},
	{
		url: "https://grafana.com/blog/index.xml",
		category: "Dev Tools",
		company: "Grafana",
	},
	{
		url: "https://hashicorp.com/blog/feed.xml",
		category: "Dev Tools",
		company: "HashiCorp",
	},
	{
		url: "https://blog.jetbrains.com/feed/",
		category: "Dev Tools",
		company: "JetBrains",
	},
	{
		url: "https://kubernetes.io/feed.xml",
		category: "Dev Tools",
		company: "Kubernetes",
	},
	{
		url: "https://blog.logrocket.com/feed/",
		category: "Dev Tools",
		company: "LogRocket",
	},
	{
		url: "https://neon.tech/blog/rss.xml",
		category: "Dev Tools",
		company: "Neon",
	},
	{
		url: "https://octopus.com/blog/feed.xml",
		category: "Dev Tools",
		company: "Octopus Deploy",
	},
	{
		url: "https://www.pulumi.com/blog/rss.xml",
		category: "Dev Tools",
		company: "Pulumi",
	},

	// ── Engenharia ─────────────────────────────────────────────────────────────
	{
		url: "https://www.architecture-weekly.com/feed",
		category: "Engenharia",
		company: "Architecture Weekly",
	},
	{
		url: "https://medium.com/feed/better-programming",
		category: "Engenharia",
		company: "Better Programming",
	},
	{
		url: "https://highscalability.com/rss/",
		category: "Engenharia",
		company: "High Scalability",
	},
	{
		url: "https://martinfowler.com/feed.atom",
		category: "Engenharia",
		company: "Martin Fowler",
	},
	{
		url: "https://blog.pragmaticengineer.com/rss/",
		category: "Engenharia",
		company: "Pragmatic Engineer",
	},
	{
		url: "https://www.smashingmagazine.com/feed/",
		category: "Engenharia",
		company: "Smashing Magazine",
	},
	{
		url: "https://stackoverflow.blog/feed/",
		category: "Engenharia",
		company: "Stack Overflow",
	},
	{
		url: "https://newsletter.systemdesign.one/feed",
		category: "Engenharia",
		company: "System Design",
	},
	{
		url: "https://thenewstack.io/feed/",
		category: "Engenharia",
		company: "The New Stack",
	},

	// ── Gaming ─────────────────────────────────────────────────────────────
	{
		url: "https://www.adrenaline.com.br/feed/",
		category: "Gaming",
		company: "Adrenaline",
	},
	{
		url: "https://www.gameinformer.com/rss.xml",
		category: "Gaming",
		company: "Game Informer",
	},
	{
		url: "https://www.gameblast.com.br/feeds/posts/default",
		category: "Gaming",
		company: "GameBlast",
	},
	{
		url: "https://www.gamespot.com/feeds/news/",
		category: "Gaming",
		company: "GameSpot",
	},
	{
		url: "https://news.xbox.com/pt-br/feed/",
		category: "Gaming",
		company: "Xbox",
	},
	{
		url: "https://www.gamesradar.com/rss/",
		category: "Gaming",
		company: "GamesRadar",
	},
	{
		url: "https://flowgames.gg/feed/",
		category: "Gaming",
		company: "Flow Games",
	},
	{
		url: "https://pt.ign.com/feed.xml",
		category: "Gaming",
		company: "IGN Brasil",
	},
	{ url: "https://kotaku.com/rss", category: "Gaming", company: "Kotaku" },
	{
		url: "https://www.nintendolife.com/feed",
		category: "Gaming",
		company: "Nintendo",
	},
	{
		url: "https://www.nintendoblast.com.br/feeds/posts/default",
		category: "Gaming",
		company: "NintendoBlast",
	},
	{
		url: "https://www.pcgamer.com/rss/",
		category: "Gaming",
		company: "PC Gamer",
	},
	{
		url: "https://www.polygon.com/rss/index.xml",
		category: "Gaming",
		company: "Polygon",
	},
	{
		url: "https://blog.playstation.com/feed/",
		category: "Gaming",
		company: "PlayStation",
	},
	{
		url: "https://www.rockpapershotgun.com/feed",
		category: "Gaming",
		company: "Rock Paper Shotgun",
	},
	{
		url: "https://store.steampowered.com/feeds/news/",
		category: "Gaming",
		company: "Steam",
	},
	{
		url: "https://www.videogameschronicle.com/feed/",
		category: "Gaming",
		company: "VGC",
	},

	// ── Mundo ─────────────────────────────────────────────────────────────
	{
		url: "https://www.aljazeera.com/xml/rss/all.xml",
		category: "Mundo",
		company: "Al Jazeera",
	},
	{
		url: "http://feeds.foxnews.com/foxnews/world",
		category: "Mundo",
		company: "Fox News",
	},
	{
		url: "https://feeds.folha.uol.com.br/mundo/rss091.xml",
		category: "Mundo",
		company: "Folha de S.Paulo",
	},
	{
		url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml",
		category: "Mundo",
		company: "NYT",
	},
	{
		url: "https://www.theguardian.com/world/rss",
		category: "Mundo",
		company: "The Guardian",
	},

	// ── Negócios ─────────────────────────────────────────────────────────────
	{
		url: "https://www.jornaldenegocios.pt/rss",
		category: "Negócios",
		company: "Jornal de Negócios",
	},
	{ url: "https://exame.com/feed/", category: "Negócios", company: "Exame" },
	// ── Open Source ─────────────────────────────────────────────────────────────
	{
		url: "https://about.gitlab.com/atom.xml",
		category: "Open Source",
		company: "GitLab",
	},
	{
		url: "https://go.dev/blog/feed.atom",
		category: "Open Source",
		company: "Go",
	},
	{
		url: "https://news.itsfoss.com/feed/",
		category: "Open Source",
		company: "It's FOSS",
	},
	{
		url: "https://lwn.net/headlines/rss",
		category: "Open Source",
		company: "LWN",
	},
	{
		url: "https://www.linux.com/feed/",
		category: "Open Source",
		company: "Linux",
	},
	{
		url: "https://nodejs.org/en/feed/blog.xml",
		category: "Open Source",
		company: "Node.js",
	},
	{
		url: "https://opensource.com/feed",
		category: "Open Source",
		company: "Opensource.com",
	},
	{
		url: "https://blog.rust-lang.org/feed.xml",
		category: "Open Source",
		company: "Rust",
	},
	{
		url: "https://devblogs.microsoft.com/typescript/feed/",
		category: "Open Source",
		company: "TypeScript",
	},

	// ── Segurança ─────────────────────────────────────────────────────────────
	{
		url: "https://www.crowdstrike.com/blog/feed/",
		category: "Segurança",
		company: "CrowdStrike",
	},
	{
		url: "https://krebsonsecurity.com/feed/",
		category: "Segurança",
		company: "Krebs on Security",
	},
	{
		url: "https://blog.malwarebytes.com/feed/",
		category: "Segurança",
		company: "Malwarebytes",
	},
	{
		url: "https://googleprojectzero.blogspot.com/feeds/posts/default",
		category: "Segurança",
		company: "Project Zero",
	},
	{
		url: "https://isc.sans.edu/rssfeed.xml",
		category: "Segurança",
		company: "SANS ISC",
	},
	{ url: "https://snyk.io/blog/feed/", category: "Segurança", company: "Snyk" },
	{
		url: "https://openssf.org/feed/",
		category: "Segurança",
		company: "OpenSSF",
	},
	{
		url: "https://socket.dev/blog/rss.xml",
		category: "Segurança",
		company: "Socket.dev",
	},
	{
		url: "https://www.reddit.com/r/netsec/.rss",
		category: "Segurança",
		company: "Reddit r/netsec",
	},
	{
		url: "https://feeds.feedburner.com/TheHackersNews",
		category: "Segurança",
		company: "The Hacker News",
	},
	{
		url: "https://unit42.paloaltonetworks.com/feed/",
		category: "Segurança",
		company: "Unit 42",
	},

	// ── Startups ─────────────────────────────────────────────────────────────
	{
		url: "https://medium.com/feed/point-nine-news",
		category: "Startups",
		company: "Point Nine",
	},
	{ url: "https://sifted.eu/feed/", category: "Startups", company: "Sifted" },

	// ── Tecnologia ─────────────────────────────────────────────────────────────
	{
		url: "https://rss.tecmundo.com.br/feed",
		category: "Tecnologia",
		company: "TecMundo",
	},
	{
		url: "https://canaltech.com.br/rss/",
		category: "Tecnologia",
		company: "Canaltech",
	},
	{
		url: "https://canaltech.com.br/rss/produtos",
		category: "Tecnologia",
		company: "Canaltech",
	},
	{
		url: "https://www.tudocelular.com/rss/",
		category: "Tecnologia",
		company: "TudoCelular",
	},
	{
		url: "https://meiobit.com/feed/",
		category: "Tecnologia",
		company: "Meio Bit",
	},

	{
		url: "https://www.wired.com/feed/rss",
		category: "Tecnologia",
		company: "Wired",
	},
	{
		url: "https://www.gizmodo.com.br/feed",
		category: "Tecnologia",
		company: "Gizmodo Brasil",
	},
	{
		url: "https://www.infoworld.com/feed/",
		category: "Tecnologia",
		company: "InfoWorld",
	},

	// ── Ciência ─────────────────────────────────────────────────────────────
	{
		url: "https://canaltech.com.br/rss/ciencia",
		category: "Ciência",
		company: "Canaltech",
	},

	// ── REGIONAL: FRANCA-SP E REGIÃO ──────────────────────────────────────────
	{
		url: "https://g1.globo.com/rss/g1/sp/ribeirao-preto-franca/",
		category: "Regional",
		company: "G1 Ribeirão Preto e Franca",
	},

	// ── fact_check ─────────────────────────────────────────────────────────────
	{
		url: "https://lupa.uol.com.br/feed/",
		category: "fact_check",
		company: "Agência Lupa",
	},
	{
		url: "https://www.boatos.org/feed",
		category: "fact_check",
		company: "Boatos.org",
	},
];

// Feeds removidos da lista padrão — desativados no banco em cada sync
const RETIRED_FEED_URLS = [
	// Gerais substituídos por feeds de seção (corta fofoca/entretenimento na fonte)
	"https://veja.abril.com.br/feed/",
	"https://www.metropoles.com/feed/",
	"https://www.bleepingcomputer.com/feed/",
	"https://css-tricks.com/feed/",
	// BBC e Eurogamer removidos da lista padrão a pedido do usuário
	"https://feeds.bbci.co.uk/news/world/rss.xml",
	"https://feeds.bbci.co.uk/portuguese/rss.xml",
	"https://www.eurogamer.net/feed",
];

function isValidFeedUrl(url: string): boolean {
	try {
		const parsed = new URL(url);
		return parsed.protocol === "http:" || parsed.protocol === "https:";
	} catch {
		return false;
	}
}

export async function syncDefaultFeeds(): Promise<void> {
	try {
		// Upsert idempotente: insere apenas fontes novas, preserva is_active de existentes
		// e não traz de volta as que o leitor excluiu
		const valid = FEED_SOURCES.filter((source) => {
			if (isValidFeedUrl(source.url)) return true;
			console.warn(`[sources] Skipping malformed feed URL: ${source.url}`);
			return false;
		});
		const seeded = await query(
			`INSERT INTO source_feeds (name, url, category, company, is_active)
			 SELECT name, url, category, company, true
			   FROM unnest($1::text[], $2::text[], $3::text[], $4::text[])
			        AS s(name, url, category, company)
			  WHERE NOT EXISTS (SELECT 1 FROM removed_feeds r WHERE r.url = s.url)
			 ON CONFLICT (url) DO NOTHING`,
			[
				valid.map((s) => s.company || "Fonte"),
				valid.map((s) => s.url),
				valid.map((s) => s.category),
				valid.map((s) => s.company ?? null),
			],
		);
		if (seeded.rowCount)
			console.log(`[sources] Seeded ${seeded.rowCount} new default sources.`);

		const retired = await query(
			"UPDATE source_feeds SET is_active = false WHERE url = ANY($1) AND is_active = true",
			[RETIRED_FEED_URLS],
		);
		if (retired.rowCount)
			console.log(`[sources] Deactivated ${retired.rowCount} retired feeds.`);
	} catch (err) {
		console.error("[sources] Failed to sync default feeds:", err);
	}
}

export async function getActiveFeeds(): Promise<
	Array<{
		url: string;
		category: string;
		company?: string;
		promptHint?: string;
		etag?: string;
		lastModified?: string;
	}>
> {
	try {
		const res = await query<{
			url: string;
			category: string;
			company: string;
			prompt_hint: string | null;
			quarantined_until: string | null;
			etag: string | null;
			last_modified: string | null;
		}>(
			"SELECT url, category, company, prompt_hint, quarantined_until, etag, last_modified FROM source_feeds WHERE is_active = true",
		);
		if (res.rows.length > 0) {
			// Quarantined feeds are skipped until their backoff expires; the static
			// fallback below is only for an empty table, never for "all quarantined".
			return res.rows
				.filter((r) => !isQuarantined(r.quarantined_until))
				.map((r) => ({
					url: r.url,
					category: r.category,
					...(r.company ? { company: r.company } : {}),
					...(r.prompt_hint ? { promptHint: r.prompt_hint } : {}),
					...(r.etag ? { etag: r.etag } : {}),
					...(r.last_modified ? { lastModified: r.last_modified } : {}),
				}));
		}
	} catch (err) {
		console.error(
			"[sources] Error loading feeds from database, falling back to static list:",
			err,
		);
	}
	return FEED_SOURCES.map((source) => ({
		...source,
		category: source.category ?? "Geral",
	}));
}

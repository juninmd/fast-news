import { useArticlesByIds } from "../../hooks/useArticlesByIds";
import type { NewsArticle } from "../../hooks/useNews";
import { NewsCard } from "./NewsCard";
import { SkeletonCard } from "./SkeletonCard";

/** A list the reader keeps by id (saved, read later), whatever the feed has loaded. */
export function ArticleShelf({
	ids,
	loaded,
	onSummarize,
}: {
	ids: string[];
	loaded: NewsArticle[];
	onSummarize: (id: string, title?: string) => void;
}) {
	const { articles, loading, failed, missing, hasMore, retry, showMore } =
		useArticlesByIds(ids, loaded, true);
	const open = (id: string) =>
		onSummarize(id, articles.find((a) => a.id === id)?.title);

	return (
		<>
			<div className="pulso-bento">
				{articles.map((article) => (
					<NewsCard key={article.id} {...article} onSummarize={open} />
				))}
				{loading && <SkeletonCard />}
			</div>
			{failed > 0 && (
				<div className="py-6 text-center text-sm" role="alert">
					<p className="text-text-secondary">
						{failed === 1
							? "1 matéria não carregou."
							: `${failed} matérias não carregaram.`}
					</p>
					<button type="button" className="pulso-chip mt-3" onClick={retry}>
						Tentar de novo
					</button>
				</div>
			)}
			{missing > 0 && (
				<p className="py-4 text-center text-sm text-text-secondary">
					{missing === 1
						? "1 matéria saiu do acervo."
						: `${missing} matérias saíram do acervo.`}
				</p>
			)}
			{hasMore && !loading && (
				<div className="py-6 text-center">
					<button type="button" className="pulso-chip" onClick={showMore}>
						Mostrar mais
					</button>
				</div>
			)}
		</>
	);
}

import { splitHighlight } from "../../lib/searchFilters";

/** Wraps the words of `query` found in `text` in <mark>; plain text without a query. */
export function Highlight({ text, query }: { text: string; query?: string }) {
	if (!query) return <>{text}</>;
	return (
		<>
			{splitHighlight(text, query).map((seg, i) =>
				seg.match ? (
					<mark
						key={i}
						className="rounded-sm bg-accent-primary/25 px-0.5 text-inherit"
					>
						{seg.text}
					</mark>
				) : (
					seg.text
				),
			)}
		</>
	);
}

import { ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

interface Credibility {
	/** 1 = trustworthy, 10 = highly suspicious. */
	fakeNewsScore: number;
	credibilityFlags: string[];
	reasoning: string;
}

const FLAG_LABELS: Record<string, string> = {
	misleading_headline: "título enganoso",
	missing_sources: "sem fontes",
	emotional_language: "linguagem emotiva",
	unverified_claims: "afirmações não verificadas",
	conspiracy_theory: "teoria da conspiração",
	satire: "sátira",
	opinion_as_fact: "opinião como fato",
	selective_data: "dados seletivos",
	out_of_context: "fora de contexto",
	fake_news: "indício de notícia falsa",
	lie: "informação falsa",
	hypocrisy: "contradição do autor",
	incoherence: "incoerência",
};

/**
 * The credibility analysis takes seconds (up to two minutes), so it runs beside
 * the text and never delays the reading.
 */
export function CredibilityNote({
	articleId,
	auto,
}: {
	articleId: string;
	/** Analyze on open; otherwise only when the reader asks. */
	auto: boolean;
}) {
	const [result, setResult] = useState<Credibility | null>(null);
	const [status, setStatus] = useState<"idle" | "loading" | "failed">(
		auto ? "loading" : "idle",
	);

	const box = useRef<HTMLDivElement>(null);

	const analyze = useCallback(
		(signal?: AbortSignal) => {
			setStatus("loading");
			fetch(`/api/news/${articleId}/credibility`, { method: "POST", signal })
				.then((r) => {
					if (!r.ok) throw new Error(`HTTP ${r.status}`);
					return r.json();
				})
				.then((d: Partial<Credibility>) => {
					if (typeof d.fakeNewsScore !== "number")
						throw new Error("no score in the answer");
					setResult({
						fakeNewsScore: d.fakeNewsScore,
						credibilityFlags: d.credibilityFlags ?? [],
						reasoning: d.reasoning ?? "",
					});
					setStatus("idle");
				})
				.catch(() => {
					if (!signal?.aborted) setStatus("failed");
				});
		},
		[articleId],
	);

	useEffect(() => {
		if (!auto) return;
		const ctrl = new AbortController();
		analyze(ctrl.signal);
		return () => ctrl.abort();
	}, [auto, analyze]);

	const flags = (result?.credibilityFlags ?? [])
		.map((f) => FLAG_LABELS[f])
		.filter(Boolean);

	return (
		<div
			ref={box}
			tabIndex={-1}
			className="mb-4 flex items-start gap-2.5 outline-none rounded-xl border border-border-subtle bg-bg-tertiary/40 px-3.5 py-2.5 text-[13px] text-text-secondary"
			aria-live="polite"
		>
			<ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
			{result ? (
				<div>
					<p className="font-semibold text-text-primary">
						Credibilidade {Math.round(11 - result.fakeNewsScore)}/10
						{flags.length > 0 && (
							<span className="font-normal text-text-secondary">
								{" "}
								· {flags.join(", ")}
							</span>
						)}
					</p>
					{result.reasoning && <p className="mt-0.5">{result.reasoning}</p>}
					<p className="mt-0.5 text-xs">Avaliação feita por IA, pode errar.</p>
				</div>
			) : status === "loading" ? (
				<p>Analisando a credibilidade…</p>
			) : (
				<p>
					{status === "failed" && "A análise de credibilidade não respondeu. "}
					<button
						type="button"
						onClick={() => {
							// The button leaves the page: keep the keyboard in the reader.
							box.current?.focus();
							analyze();
						}}
						className="font-semibold text-accent-primary hover:underline"
					>
						{status === "failed" ? "Tentar de novo" : "Analisar credibilidade"}
					</button>
				</p>
			)}
		</div>
	);
}

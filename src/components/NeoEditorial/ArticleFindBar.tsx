import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { useEffect, useRef } from "react";

interface ArticleFindBarProps {
	query: string;
	total: number;
	active: number;
	onQueryChange: (value: string) => void;
	onPrev: () => void;
	onNext: () => void;
	onClose: () => void;
}

const BUTTON =
	"rounded-lg p-1.5 text-text-secondary transition-colors hover:bg-bg-tertiary disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent";

/** In-reader search: highlights matches and jumps between them without hiding the article. */
export function ArticleFindBar({
	query,
	total,
	active,
	onQueryChange,
	onPrev,
	onNext,
	onClose,
}: ArticleFindBarProps) {
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		inputRef.current?.focus();
		inputRef.current?.select();
	}, []);

	const status =
		query.trim() === ""
			? ""
			: total === 0
				? "Nenhum resultado"
				: `${active + 1} de ${total}`;

	return (
		<div
			role="search"
			aria-label="Buscar no texto"
			className="flex flex-shrink-0 items-center gap-2 border-b border-border-subtle bg-bg-secondary px-4 py-2"
		>
			<Search className="h-4 w-4 shrink-0 text-text-secondary" aria-hidden />
			<input
				ref={inputRef}
				type="text"
				inputMode="search"
				enterKeyHint="search"
				value={query}
				onChange={(e) => onQueryChange(e.target.value)}
				onKeyDown={(e) => {
					if (e.key === "Enter") {
						e.preventDefault();
						if (e.shiftKey) onPrev();
						else onNext();
					}
					if (e.key === "Escape") {
						e.preventDefault();
						e.stopPropagation();
						onClose();
					}
				}}
				placeholder="Buscar no texto"
				aria-label="Buscar no texto"
				className="min-w-0 flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-secondary"
			/>
			<span
				role="status"
				aria-live="polite"
				className="min-w-[6.5rem] text-right font-mono text-xs tabular-nums text-text-secondary"
			>
				{status}
			</span>
			<button
				type="button"
				onClick={onPrev}
				disabled={total === 0}
				aria-label="Ocorrência anterior"
				title="Anterior (Shift+Enter)"
				className={BUTTON}
			>
				<ChevronUp className="h-4 w-4" />
			</button>
			<button
				type="button"
				onClick={onNext}
				disabled={total === 0}
				aria-label="Próxima ocorrência"
				title="Próxima (Enter)"
				className={BUTTON}
			>
				<ChevronDown className="h-4 w-4" />
			</button>
			<button
				type="button"
				onClick={onClose}
				aria-label="Fechar busca"
				title="Fechar busca (Esc)"
				className={BUTTON}
			>
				<X className="h-4 w-4" />
			</button>
		</div>
	);
}

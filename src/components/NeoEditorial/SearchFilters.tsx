import {
	activeSearchFilterCount,
	type DateRange,
	DEFAULT_SEARCH_FILTERS,
	facet,
	type SearchFilterState,
} from "../../lib/searchFilters";
import { Segmented } from "../Pulso/Segmented";

const RANGES = [
	["any", "Qualquer data"],
	["24h", "24 h"],
	["7d", "7 dias"],
	["30d", "30 dias"],
] as const satisfies ReadonlyArray<readonly [DateRange, string]>;

interface Props {
	items: Array<{ source: string; category: string }>;
	value: SearchFilterState;
	onChange: (next: SearchFilterState) => void;
}

const SELECT =
	"pulso-chip max-w-[11rem] cursor-pointer bg-bg-secondary text-text-primary";

/** Source / category / date filters over the results already on screen. */
export function SearchFilters({ items, value, onChange }: Props) {
	const sources = facet(items, (i) => i.source);
	const categories = facet(items, (i) => i.category);
	const active = activeSearchFilterCount(value);

	return (
		<div
			className="mb-3 flex flex-wrap items-center gap-2"
			role="group"
			aria-label="Filtros da busca"
		>
			<select
				className={SELECT}
				aria-label="Filtrar por fonte"
				value={value.source}
				onChange={(e) => onChange({ ...value, source: e.target.value })}
			>
				<option value="">Todas as fontes</option>
				{sources.map((s) => (
					<option key={s.value} value={s.value}>
						{s.value} ({s.count})
					</option>
				))}
			</select>
			<select
				className={SELECT}
				aria-label="Filtrar por categoria"
				value={value.category}
				onChange={(e) => onChange({ ...value, category: e.target.value })}
			>
				<option value="">Todas as categorias</option>
				{categories.map((c) => (
					<option key={c.value} value={c.value}>
						{c.value} ({c.count})
					</option>
				))}
			</select>
			<Segmented
				label="Período"
				value={value.range}
				options={RANGES}
				onChange={(range) => onChange({ ...value, range })}
			/>
			{active > 0 && (
				<button
					type="button"
					className="text-xs font-semibold text-accent-primary hover:underline"
					onClick={() => onChange(DEFAULT_SEARCH_FILTERS)}
				>
					Limpar filtros ({active})
				</button>
			)}
		</div>
	);
}

import { X } from "lucide-react";
import { useState } from "react";
import { useReaderControls } from "../../hooks/useReaderControls";
import { activeControlCount } from "../../lib/readerControls";

function Chips({
	label,
	items,
	onRemove,
}: {
	label: string;
	items: string[];
	onRemove: (v: string) => void;
}) {
	if (items.length === 0) return null;
	return (
		<ul className="flex flex-wrap gap-1.5" aria-label={label}>
			{items.map((v) => (
				<li key={v}>
					<button
						type="button"
						className="pulso-chip !px-2.5 !py-1 !text-xs"
						aria-label={`Remover ${v} de ${label.toLowerCase()}`}
						onClick={() => onRemove(v)}
					>
						{v}
						<X className="h-3 w-3" aria-hidden />
					</button>
				</li>
			))}
		</ul>
	);
}

/** Lists what the reader has muted and lets them add words or undo any mute. */
export function ReaderControlsSection() {
	const r = useReaderControls();
	const [word, setWord] = useState("");
	const total = activeControlCount(r.controls);

	return (
		<section className="space-y-2" aria-label="Silenciados">
			<p className="pulso-eyebrow">
				Silenciados{total > 0 ? ` · ${total}` : ""}
			</p>
			<form
				className="flex gap-2"
				onSubmit={(e) => {
					e.preventDefault();
					r.muteWord(word);
					setWord("");
				}}
			>
				<input
					value={word}
					onChange={(e) => setWord(e.target.value)}
					placeholder="Silenciar palavra"
					aria-label="Silenciar palavra"
					maxLength={40}
					className="min-w-0 flex-1 rounded-xl border border-border-subtle bg-bg-primary px-3 py-2 text-sm outline-none focus:border-accent-primary"
				/>
				<button type="submit" className="pulso-chip" disabled={!word.trim()}>
					Silenciar
				</button>
			</form>
			<Chips
				label="Palavras"
				items={r.controls.mutedWords}
				onRemove={r.unmuteWord}
			/>
			<Chips
				label="Fontes"
				items={r.controls.mutedSources}
				onRemove={r.unmuteSource}
			/>
			<Chips
				label="Temas ocultos"
				items={r.controls.hiddenCategories}
				onRemove={r.showCategory}
			/>
			{total === 0 && (
				<p className="text-xs text-text-secondary">
					Use ••• num card para silenciar uma fonte ou ocultar um tema.
				</p>
			)}
		</section>
	);
}

import { BellOff, EyeOff } from "lucide-react";
import { useReaderControls } from "../../hooks/useReaderControls";

/** Inline strip (the card clips overflow, so no popover) with the per-card mute actions. */
export function CardReaderMenu({
	source,
	category,
}: {
	source: string;
	category: string;
}) {
	const { muteSource, hideCategory } = useReaderControls();
	return (
		<div
			role="group"
			aria-label="Controles do leitor"
			className="flex flex-wrap gap-1.5 pt-1.5"
		>
			<button
				type="button"
				className="pulso-chip !px-2.5 !py-1 !text-xs"
				onClick={() => muteSource(source)}
			>
				<BellOff className="h-3 w-3" aria-hidden />
				Silenciar {source}
			</button>
			<button
				type="button"
				className="pulso-chip !px-2.5 !py-1 !text-xs"
				onClick={() => hideCategory(category)}
			>
				<EyeOff className="h-3 w-3" aria-hidden />
				Ocultar {category}
			</button>
		</div>
	);
}

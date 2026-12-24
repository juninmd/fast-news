import { Tabs } from "@juninmd/sonido";
import { useEffect, useRef } from "react";
import { CATEGORIES } from "../../lib/categories";

interface CategoryTabsProps {
	activeCategory: string;
	onCategoryChange: (category: string) => void;
}

/** Editorias horizontais; teclado, ARIA e a barra ativa vêm do Tabs do Sonido. */
export function CategoryTabs({
	activeCategory,
	onCategoryChange,
}: CategoryTabsProps) {
	const box = useRef<HTMLDivElement>(null);

	// The row scrolls sideways: centering the chosen tab uncovers the next ones,
	// so a mouse without horizontal wheel reaches all of them.
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs when the selection moves
	useEffect(() => {
		box.current
			?.querySelector('[role="tab"][aria-selected="true"]')
			?.scrollIntoView?.({ inline: "center", block: "nearest" });
	}, [activeCategory]);

	return (
		<div ref={box}>
			<Tabs
				label="Categorias"
				variant="underline"
				value={activeCategory}
				onChange={onCategoryChange}
				items={CATEGORIES}
				className="pulso-cats-sonido"
			/>
		</div>
	);
}

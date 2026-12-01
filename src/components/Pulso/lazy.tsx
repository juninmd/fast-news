import { type ComponentProps, lazy, Suspense } from "react";

const WordWheelImpl = lazy(() =>
	import("./WordWheel").then((m) => ({ default: m.WordWheel })),
);
const TrendingPanelImpl = lazy(() =>
	import("../NeoEditorial/TrendingPanel").then((m) => ({
		default: m.TrendingPanel,
	})),
);

// Fixed-height placeholders keep layout steady while the chunk loads.
export function WordWheel(props: ComponentProps<typeof WordWheelImpl>) {
	return (
		<Suspense fallback={<div className="min-h-64" aria-hidden />}>
			<WordWheelImpl {...props} />
		</Suspense>
	);
}

export function TrendingPanel(props: ComponentProps<typeof TrendingPanelImpl>) {
	return (
		<Suspense fallback={<div className="min-h-64" aria-hidden />}>
			<TrendingPanelImpl {...props} />
		</Suspense>
	);
}

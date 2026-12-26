import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ArticleNode, GraphEdge, StoryNode } from "../../hooks/useStories";
import { formatDate } from "../../utils/format";
import {
	GRAPH_GROUPS,
	type GraphGroup,
	groupOf,
	OTHER_GROUP,
} from "./graphGroups";
import { type Positions, RESTING_SPEED, stepLayout } from "./graphLayout";

interface Props {
	nodes: ArticleNode[];
	edges: GraphEdge[];
	stories: StoryNode[];
	onNodeClick?: (node: ArticleNode) => void;
	height?: number;
}

const HIT_RADIUS = 14;
const MAX_STEPS = 900;
const isDark = () => document.documentElement.classList.contains("dark");

// Simple canvas-based force graph (no deps)
export function CorrelationGraph({
	nodes,
	edges,
	onNodeClick,
	height = 400,
}: Props) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const posRef = useRef<Positions>(new Map());
	const drawRef = useRef<(() => void) | null>(null);
	const touchRef = useRef(false);
	const [hovered, setHovered] = useState<ArticleNode | null>(null);
	const [picked, setPicked] = useState<GraphGroup | null>(null);
	const [dark, setDark] = useState(isDark);

	const groups = useMemo(() => {
		const count = new Map<GraphGroup, number>();
		for (const n of nodes) {
			const g = groupOf(n.category);
			count.set(g, (count.get(g) ?? 0) + 1);
		}
		return [...GRAPH_GROUPS, OTHER_GROUP]
			.filter((group) => count.has(group))
			.map((group) => ({ group, total: count.get(group) ?? 0 }));
	}, [nodes]);
	const active = groups.some((g) => g.group === picked) ? picked : null;

	useEffect(() => {
		const watch = new MutationObserver(() => setDark(isDark()));
		watch.observe(document.documentElement, { attributeFilter: ["class"] });
		return () => watch.disconnect();
	}, []);

	// Drawing is apart from the simulation: hovering repaints once instead of restarting it.
	useEffect(() => {
		drawRef.current = () => {
			const canvas = canvasRef.current;
			const ctx = canvas?.getContext("2d");
			if (!canvas || !ctx) return;
			const scale = window.devicePixelRatio || 1;
			ctx.setTransform(scale, 0, 0, scale, 0, 0);
			ctx.clearRect(0, 0, canvas.width, canvas.height);
			const shown = new Set(
				nodes
					.filter((n) => !active || groupOf(n.category) === active)
					.map((n) => n.id),
			);

			// Edges — a visibility floor keeps weak-but-real correlations from
			// vanishing entirely; strength still reads through width/opacity.
			for (const e of edges) {
				const a = posRef.current.get(e.source);
				const b = posRef.current.get(e.target);
				if (!a || !b) continue;
				const faded = !shown.has(e.source) && !shown.has(e.target);
				const touches = hovered?.id === e.source || hovered?.id === e.target;
				const strength = faded ? 0.08 : 0.2 + e.similarity * 0.4;
				ctx.beginPath();
				ctx.moveTo(a.x, a.y);
				ctx.lineTo(b.x, b.y);
				ctx.strokeStyle = `rgba(${dark ? "148,163,184" : "71,85,105"},${touches ? 1 : strength})`;
				ctx.lineWidth = 1 + e.similarity;
				ctx.stroke();
			}
			for (const n of nodes) {
				const p = posRef.current.get(n.id);
				if (!p) continue;
				const isHovered = hovered?.id === n.id;
				ctx.globalAlpha = shown.has(n.id) || isHovered ? 1 : 0.15;
				ctx.beginPath();
				ctx.arc(p.x, p.y, isHovered ? 10 : 7, 0, Math.PI * 2);
				ctx.fillStyle = groupOf(n.category)[dark ? "dark" : "light"];
				ctx.fill();
				if (isHovered) {
					ctx.strokeStyle = dark ? "#ffffff" : "#0f172a";
					ctx.lineWidth = 2;
					ctx.stroke();
				}
			}
			ctx.globalAlpha = 1;
		};
		drawRef.current?.();
	}, [nodes, edges, hovered, active, dark]);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas || !nodes.length) return;
		const positions = posRef.current;
		let width = 0;
		let frame = 0;

		const ids = new Set(nodes.map((n) => n.id));
		for (const id of positions.keys()) if (!ids.has(id)) positions.delete(id);

		const start = () => {
			cancelAnimationFrame(frame);
			width = canvas.offsetWidth;
			const scale = window.devicePixelRatio || 1;
			canvas.width = Math.round(width * scale);
			canvas.height = Math.round(height * scale);
			for (const id of ids)
				if (!positions.has(id))
					positions.set(id, {
						x: Math.random() * width,
						y: Math.random() * height,
						vx: 0,
						vy: 0,
					});
			let steps = 0;
			const advance = () =>
				++steps < MAX_STEPS &&
				stepLayout(positions, edges, width, height) > RESTING_SPEED;
			if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
				while (advance());
				drawRef.current?.();
				return;
			}
			const tick = () => {
				const moving = advance();
				drawRef.current?.();
				// At rest nothing changes, so stop asking for frames.
				if (moving) frame = requestAnimationFrame(tick);
			};
			frame = requestAnimationFrame(tick);
		};

		start();
		const resize = new ResizeObserver(() => {
			if (canvas.offsetWidth !== width) start();
		});
		resize.observe(canvas);
		return () => {
			cancelAnimationFrame(frame);
			resize.disconnect();
		};
	}, [nodes, edges, height]);

	function nodeAt(e: React.MouseEvent<HTMLCanvasElement>): ArticleNode | null {
		const rect = e.currentTarget.getBoundingClientRect();
		let best: ArticleNode | null = null;
		let bestDist = HIT_RADIUS;
		for (const n of nodes) {
			const p = posRef.current.get(n.id);
			if (!p) continue;
			const dist = Math.hypot(
				p.x - (e.clientX - rect.left),
				p.y - (e.clientY - rect.top),
			);
			if (dist < bestDist) {
				best = n;
				bestDist = dist;
			}
		}
		return best;
	}

	function handleClick(e: React.MouseEvent<HTMLCanvasElement>) {
		const node = nodeAt(e);
		// A finger has no hover: the first tap says what the dot is, the second opens it.
		if (touchRef.current && node?.id !== hovered?.id) setHovered(node);
		else if (node) onNodeClick?.(node);
	}

	const tip = hovered && posRef.current.get(hovered.id);
	const tipRight = !!tip && tip.x > (canvasRef.current?.offsetWidth ?? 0) / 2;

	return (
		<div className="glass relative overflow-hidden">
			{nodes.length === 0 && (
				<div
					className="flex items-center justify-center text-sm text-text-secondary"
					style={{ height }}
				>
					Sem artigos recentes o suficiente para desenhar o grafo.
				</div>
			)}
			{nodes.length > 0 && edges.length === 0 && (
				<p className="px-4 pt-3 text-xs text-text-secondary">
					{nodes.length} artigos nas últimas 48h, mas nenhuma correlação forte o
					bastante entre eles ainda.
				</p>
			)}
			{nodes.length > 0 && (
				<fieldset className="flex flex-wrap gap-1.5 px-3 pt-3 text-xs">
					<legend className="sr-only">Destacar um assunto no grafo</legend>
					{groups.map(({ group, total }) => (
						<button
							key={group.label}
							type="button"
							aria-pressed={active === group}
							onClick={() => setPicked(active === group ? null : group)}
							className="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle px-2.5 text-text-secondary hover:text-text-primary aria-pressed:border-current aria-pressed:text-text-primary"
						>
							<span
								aria-hidden
								className="size-2.5 rounded-full"
								style={{ background: group[dark ? "dark" : "light"] }}
							/>
							{group.label}
							<span className="tabular-nums opacity-80">{total}</span>
						</button>
					))}
				</fieldset>
			)}
			<div className="relative">
				<canvas
					ref={canvasRef}
					role="img"
					aria-label={`Grafo com ${nodes.length} artigos e ${edges.length} ligações. Os mesmos artigos estão no Feed.`}
					style={{ width: "100%", height: nodes.length ? height : 0 }}
					onPointerDown={(e) => {
						touchRef.current = e.pointerType === "touch";
					}}
					onPointerMove={(e) => {
						if (e.pointerType !== "touch") setHovered(nodeAt(e));
					}}
					onPointerLeave={(e) => {
						if (e.pointerType !== "touch") setHovered(null);
					}}
					onClick={handleClick}
					className={hovered ? "cursor-pointer" : ""}
				/>
				{hovered && tip && (
					<div
						className="pointer-events-none absolute z-10 w-64 border border-border-subtle bg-bg-primary p-2.5 text-xs shadow-lg"
						style={{
							left: tipRight ? undefined : tip.x + 16,
							right: tipRight
								? (canvasRef.current?.offsetWidth ?? 0) - tip.x + 16
								: undefined,
							...(tip.y > height / 2
								? { bottom: height - tip.y - 12 }
								: { top: tip.y - 12 }),
						}}
					>
						<p className="text-sm font-semibold text-text-primary">
							{hovered.title}
						</p>
						<p className="mt-1 text-text-secondary">
							{[
								hovered.source,
								hovered.category,
								formatDate(hovered.publishedAt),
							]
								.filter(Boolean)
								.join(" · ")}
						</p>
					</div>
				)}
			</div>
		</div>
	);
}

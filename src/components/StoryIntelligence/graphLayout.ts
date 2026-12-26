import type { GraphEdge } from "../../hooks/useStories";

export interface Point {
	x: number;
	y: number;
	vx: number;
	vy: number;
}
export type Positions = Map<string, Point>;

const REPEL = 1200;
const ATTRACT = 0.01;
const DAMPING = 0.85;
const CENTER_PULL = 0.002;
const MARGIN = 20;
/** Below this, in pixels per step, nobody sees the movement. */
export const RESTING_SPEED = 0.05;

/** Moves every point one step and returns the fastest move, so the caller knows when to stop. */
export function stepLayout(
	positions: Positions,
	edges: GraphEdge[],
	width: number,
	height: number,
): number {
	const points = [...positions.values()];
	for (let i = 0; i < points.length; i++) {
		for (let j = i + 1; j < points.length; j++) {
			const a = points[i] as Point;
			const b = points[j] as Point;
			const dx = b.x - a.x;
			const dy = b.y - a.y;
			const dist = Math.sqrt(dx * dx + dy * dy) || 1;
			const force = REPEL / (dist * dist);
			a.vx -= (dx / dist) * force;
			a.vy -= (dy / dist) * force;
			b.vx += (dx / dist) * force;
			b.vy += (dy / dist) * force;
		}
	}
	for (const e of edges) {
		const a = positions.get(e.source);
		const b = positions.get(e.target);
		if (!a || !b) continue;
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const dist = Math.sqrt(dx * dx + dy * dy) || 1;
		const force = (dist - (80 + (1 - e.similarity) * 120)) * ATTRACT;
		a.vx += (dx / dist) * force;
		a.vy += (dy / dist) * force;
		b.vx -= (dx / dist) * force;
		b.vy -= (dy / dist) * force;
	}
	let fastest = 0;
	for (const p of points) {
		p.vx = (p.vx + (width / 2 - p.x) * CENTER_PULL) * DAMPING;
		p.vy = (p.vy + (height / 2 - p.y) * CENTER_PULL) * DAMPING;
		const x = Math.max(MARGIN, Math.min(width - MARGIN, p.x + p.vx));
		const y = Math.max(MARGIN, Math.min(height - MARGIN, p.y + p.vy));
		fastest = Math.max(fastest, Math.abs(x - p.x), Math.abs(y - p.y));
		p.x = x;
		p.y = y;
	}
	return fastest;
}

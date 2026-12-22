export function formatDate(date: Date | string | null | undefined): string {
	if (!date) return "";

	const now = new Date();
	const d = new Date(date);
	const diff = now.getTime() - d.getTime();
	const seconds = Math.floor(diff / 1000);
	const minutes = Math.floor(seconds / 60);
	const hours = Math.floor(minutes / 60);
	const days = Math.floor(hours / 24);

	if (seconds < 60) return "Agora";
	if (minutes < 60) return `${minutes}m atrás`;
	if (hours < 24) return `${hours}h atrás`;
	if (days < 7) return `${days}d atrás`;

	return d.toLocaleDateString("pt-BR", {
		day: "2-digit",
		month: "2-digit",
		year: days > 365 ? "numeric" : undefined,
	});
}

export function formatDateRelative(date: Date | string): {
	value: number;
	unit: string;
} {
	const now = new Date();
	const d = new Date(date);
	const diff = now.getTime() - d.getTime();
	const minutes = Math.floor(diff / (1000 * 60));
	const hours = Math.floor(minutes / 60);
	const days = Math.floor(hours / 24);

	if (minutes < 60) return { value: minutes, unit: "minuto" };
	if (hours < 24) return { value: hours, unit: "hora" };
	return { value: days, unit: "dia" };
}

/** Compact age for dense lists: 5min, 3h, 2d, then the date. */
export function timeAgoShort(date: Date | string | null | undefined): string {
	// new Date(null) is the epoch: an undated article would read "31/12/1969".
	if (!date) return "";
	const d = new Date(date);
	if (Number.isNaN(d.getTime())) return "";
	const diff = Date.now() - d.getTime();
	if (diff < 0) return d.toLocaleDateString("pt-BR");
	const hours = Math.floor(diff / 3_600_000);
	if (hours < 1) return `${Math.max(1, Math.floor(diff / 60_000))}min`;
	if (hours < 24) return `${hours}h`;
	const days = Math.floor(hours / 24);
	if (days < 7) return `${days}d`;
	return d.toLocaleDateString("pt-BR");
}

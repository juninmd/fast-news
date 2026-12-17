import { StatTile } from "@juninmd/sonido";
import React, { useCallback, useEffect, useState } from "react";
import { adminFetch } from "../../services/adminFetch.js";

interface Feed {
	id: string;
	name: string;
	url: string;
	category: string;
	company?: string;
	isActive: boolean;
	lastFetched?: string;
}

interface SourceHealth {
	id: string;
	name: string;
	status: "healthy" | "degraded" | "quarantined" | "disabled" | "unknown";
	consecutiveFailures: number;
	lastError: string | null;
	lastSuccessAt: string | null;
	quarantinedUntil: string | null;
	articlesLast24h: number;
}

// Status colors come from the AA tone tokens, so they read in both themes.
const STATUS_STYLE: Record<SourceHealth["status"], string> = {
	healthy: "text-tone-ok",
	degraded: "text-tone-warn",
	quarantined: "text-tone-danger",
	disabled: "text-text-secondary",
	unknown: "text-text-secondary",
};

const DEPENDENCY_LABEL: Record<string, string> = {
	database: "Banco de dados",
	redis: "Redis",
	ollama: "Ollama",
};

const STATUS_LABEL: Record<SourceHealth["status"], string> = {
	healthy: "saudáveis",
	degraded: "instáveis",
	quarantined: "em quarentena",
	disabled: "desativadas",
	unknown: "sem leitura",
};

interface HealthData {
	status: string;
	uptime: number;
	dependencies: {
		database: { status: string; latencyMs: number };
		redis: { status: string; latencyMs: number };
		ollama: { status: string; latencyMs: number };
	};
}

/** "No ar" in green or "Fora do ar" in red, with a dot, so the state reads at a glance. */
function ServiceState({ up }: { up: boolean }) {
	return (
		<span
			className={`inline-flex items-center gap-2 ${up ? "text-tone-ok" : "text-tone-danger"}`}
		>
			<span aria-hidden className="size-2.5 shrink-0 rounded-full bg-current" />
			{up ? "No ar" : "Fora do ar"}
		</span>
	);
}

export function StatusPanel() {
	const [health, setHealth] = useState<HealthData | null>(null);
	const [feeds, setFeeds] = useState<Feed[]>([]);
	const [newFeed, setNewFeed] = useState({
		name: "",
		url: "",
		category: "Tecnologia",
		company: "",
	});
	const [, setLoading] = useState(true);
	const [sources, setSources] = useState<{
		data: SourceHealth[];
		summary: Record<string, number>;
	} | null>(null);

	const loadData = useCallback(async () => {
		try {
			const [hRes, fRes, sRes] = await Promise.all([
				fetch("/health"),
				fetch("/api/news/feeds/list"),
				fetch("/api/sources"),
			]);
			if (sRes.ok) setSources(await sRes.json());
			if (hRes.ok) setHealth(await hRes.json());
			if (fRes.ok) {
				const data = await fRes.json();
				setFeeds(data.data || []);
			}
		} catch (err) {
			console.error(err);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		loadData();
	}, [loadData]);

	const handleToggle = async (id: string, active: boolean) => {
		await adminFetch("/api/news/feeds/toggle", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ id, isActive: !active }),
		});
		setFeeds(feeds.map((f) => (f.id === id ? { ...f, isActive: !active } : f)));
	};

	const handleDelete = async (id: string) => {
		if (!confirm("Excluir este feed?")) return;
		await adminFetch(`/api/news/feeds/${id}`, { method: "DELETE" });
		setFeeds(feeds.filter((f) => f.id !== id));
	};

	const handleAdd = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!newFeed.name || !newFeed.url) return;
		await adminFetch("/api/news/feeds/add", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(newFeed),
		});
		setNewFeed({ name: "", url: "", category: "Tecnologia", company: "" });
		loadData();
	};

	return (
		<div className="space-y-6">
			{/* Health dashboard */}
			<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
				{health &&
					Object.entries(health.dependencies ?? {}).map(([name, status]) => (
						<StatTile
							key={name}
							label={DEPENDENCY_LABEL[name] ?? name}
							value={<ServiceState up={status.status === "up"} />}
							hint={`Latência: ${status.latencyMs ?? 0} ms`}
							tone={status.status === "up" ? "success" : "danger"}
						/>
					))}
			</div>

			{/* Source health: failing feeds are quarantined automatically with backoff */}
			{sources && (
				<section className="pulso-panel space-y-3 p-5">
					<h3 className="font-display text-lg font-bold text-text-primary">
						Saúde das fontes
					</h3>
					<div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
						{(Object.keys(STATUS_LABEL) as SourceHealth["status"][]).map(
							(status) =>
								sources.summary[status] ? (
									<span key={status} className={STATUS_STYLE[status]}>
										{sources.summary[status]} {STATUS_LABEL[status]}
									</span>
								) : null,
						)}
					</div>
					<ul className="divide-y divide-border-subtle/50 text-sm">
						{sources.data
							.filter(
								(s) => s.status === "quarantined" || s.status === "degraded",
							)
							.slice(0, 20)
							.map((s) => (
								<li key={s.id} className="py-2">
									<span className={`font-medium ${STATUS_STYLE[s.status]}`}>
										{s.name}
									</span>
									<span className="ml-2 text-[13px] text-text-secondary">
										{s.consecutiveFailures} falhas seguidas
										{s.lastSuccessAt
											? ` · último sucesso ${new Date(s.lastSuccessAt).toLocaleString("pt-BR")}`
											: " · nunca leu com sucesso"}
										{s.quarantinedUntil
											? ` · volta ${new Date(s.quarantinedUntil).toLocaleString("pt-BR")}`
											: ""}
									</span>
									{s.lastError && (
										<p className="truncate text-[13px] text-text-secondary">
											{s.lastError}
										</p>
									)}
								</li>
							))}
					</ul>
				</section>
			)}

			{/* Feeds CRUD */}
			<section className="pulso-panel space-y-4 p-5">
				<h3 className="font-display text-lg font-bold text-text-primary">
					Feeds RSS
				</h3>
				<form
					onSubmit={handleAdd}
					className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr_1fr_auto]"
				>
					<input
						placeholder="Nome"
						aria-label="Nome do feed"
						value={newFeed.name}
						onChange={(e) => setNewFeed({ ...newFeed, name: e.target.value })}
						className="pulso-field"
					/>
					<input
						placeholder="URL do RSS"
						aria-label="URL do RSS"
						type="url"
						value={newFeed.url}
						onChange={(e) => setNewFeed({ ...newFeed, url: e.target.value })}
						className="pulso-field"
					/>
					<input
						placeholder="Categoria"
						aria-label="Categoria"
						value={newFeed.category}
						onChange={(e) =>
							setNewFeed({ ...newFeed, category: e.target.value })
						}
						className="pulso-field"
					/>
					<button type="submit" className="pulso-btn">
						Adicionar feed
					</button>
				</form>

				<div className="overflow-x-auto">
					<table className="min-w-full text-left text-sm">
						<thead>
							<tr className="border-b border-border-subtle text-[13px] text-text-secondary">
								<th className="py-2">Nome</th>
								<th className="py-2">URL</th>
								<th className="py-2">Categoria</th>
								<th className="py-2 text-center">Status</th>
								<th className="py-2 text-right">Ações</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border-subtle/50">
							{feeds.map((feed) => (
								<tr key={feed.id}>
									<td className="py-3 font-medium text-text-primary">
										{feed.name}
									</td>
									<td
										className="max-w-[200px] truncate py-3 text-[13px] text-text-secondary"
										title={feed.url}
									>
										{feed.url}
									</td>
									<td className="py-3 text-text-secondary">{feed.category}</td>
									<td className="py-3 text-center">
										<button
											type="button"
											onClick={() => handleToggle(feed.id, feed.isActive)}
											aria-pressed={feed.isActive}
											className={`min-h-8 rounded-full border px-3 text-[13px] font-semibold transition-colors ${
												feed.isActive
													? "border-tone-ok/40 bg-tone-ok/10 text-tone-ok"
													: "border-tone-danger/40 bg-tone-danger/10 text-tone-danger"
											}`}
										>
											{feed.isActive ? "Ativo" : "Inativo"}
										</button>
									</td>
									<td className="py-3 text-right">
										<button
											type="button"
											onClick={() => handleDelete(feed.id)}
											className="min-h-8 px-2 text-[13px] font-semibold text-tone-danger hover:underline"
										>
											Excluir
										</button>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</section>
		</div>
	);
}

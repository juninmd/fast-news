import { createHash } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

/**
 * Autenticação GitHub para o endpoint MCP (contrato: juninmd/megabrain docs/mcp-auth.md).
 * Valida o Bearer em GET https://api.github.com/user e aceita só logins da allowlist.
 * Cacheia pelo hash do token (nunca o token); erro de rede = negado.
 */
const GITHUB_USER_URL = "https://api.github.com/user";
const OK_TTL_MS = 5 * 60_000;
const DENY_TTL_MS = 60_000;

export type FetchLike = (
	url: string,
	init: RequestInit,
) => Promise<globalThis.Response>;

export function parseAllowedLogins(raw: string | undefined): Set<string> {
	return new Set(
		(raw ?? "")
			.split(",")
			.map((s) => s.trim().toLowerCase())
			.filter(Boolean),
	);
}

export function createGithubVerifier(
	allowed: Set<string>,
	fetchImpl: FetchLike = fetch,
	now: () => number = Date.now,
) {
	const cache = new Map<string, { until: number; login: string | null }>();
	return async function loginFor(token: string): Promise<string | null> {
		if (!token || allowed.size === 0) return null;
		const key = createHash("sha256").update(token).digest("hex");
		const hit = cache.get(key);
		const t = now();
		if (hit && hit.until > t) return hit.login;
		let login: string | null = null;
		try {
			const res = await fetchImpl(GITHUB_USER_URL, {
				headers: {
					Authorization: `Bearer ${token}`,
					Accept: "application/vnd.github+json",
					"X-GitHub-Api-Version": "2022-11-28",
					"User-Agent": "fast-news-mcp",
				},
				signal: AbortSignal.timeout(10_000),
			});
			if (res.ok) {
				const body = (await res.json()) as { login?: unknown };
				if (
					typeof body.login === "string" &&
					allowed.has(body.login.toLowerCase())
				)
					login = body.login;
			}
		} catch {
			login = null;
		}
		cache.set(key, { until: t + (login ? OK_TTL_MS : DENY_TTL_MS), login });
		if (cache.size > 1024)
			for (const [k, v] of cache) if (v.until <= t) cache.delete(k);
		return login;
	};
}

export function requireGithubLogin(
	loginFor: (token: string) => Promise<string | null>,
) {
	return async (req: Request, res: Response, next: NextFunction) => {
		const header = req.headers.authorization ?? "";
		const token = header.toLowerCase().startsWith("bearer ")
			? header.slice(7).trim()
			: "";
		const login = await loginFor(token);
		if (!login) {
			res.setHeader("WWW-Authenticate", 'Bearer realm="fast-news-mcp"');
			return res.status(401).json({ error: "GitHub authentication required" });
		}
		res.locals["githubLogin"] = login;
		return next();
	};
}

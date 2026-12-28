// No navegador o app fala com a mesma origem (proxy do Vite / backend que serve o
// build). Dentro do app nativo (Capacitor) a origem é local, então os caminhos
// "/api" e "/health" são reescritos para a API publicada.
export const API_URL = (
	import.meta.env.VITE_API_URL || "https://fast-news.antonio-code.duckdns.org"
).replace(/\/+$/, "");

/** Acima dos 45 s que a busca espera pelos embeddings antes de cair no texto. */
export const RESPONSE_TIMEOUT_MS = 60_000;

const isNative = () => !!globalThis.Capacitor?.isNativePlatform?.();
const isApiPath = (path) => /^\/(api|health)(?=[/?#]|$)/.test(path);

/** Um URL já resolvido contra a origem local do app, de volta para caminho. */
function localPath(href) {
	const { origin, pathname, search, hash } = new URL(href);
	return origin === globalThis.location?.origin
		? `${pathname}${search}${hash}`
		: "";
}

export function resolveApiUrl(input) {
	if (typeof input === "string") {
		return isApiPath(input) ? `${API_URL}${input}` : input;
	}
	const path = localPath(input.url ?? input.href);
	return isApiPath(path) ? `${API_URL}${path}` : input;
}

/** O corpo é lido antes: repassado como stream, só seria aceito em HTTP/2. */
async function moveRequest(request, url) {
	const { method, headers, signal, credentials, cache, redirect } = request;
	const body = /^(GET|HEAD)$/.test(method) ? undefined : await request.blob();
	return new Request(url, {
		method,
		headers,
		signal,
		credentials,
		cache,
		redirect,
		body,
	});
}

/**
 * Leitura sem resposta não pode deixar a tela carregando para sempre. O prazo vale
 * até chegar o cabeçalho; envios (POST) ficam de fora, porque resumo e conversa demoram.
 */
async function fetchWithDeadline(fetch, input, init) {
	const outer = init?.signal ?? input.signal;
	const inner = new AbortController();
	const forward = () => inner.abort(outer.reason);
	if (outer?.aborted) forward();
	else outer?.addEventListener("abort", forward, { once: true });
	const timer = setTimeout(
		() =>
			inner.abort(
				new DOMException("A API não respondeu a tempo.", "TimeoutError"),
			),
		RESPONSE_TIMEOUT_MS,
	);
	try {
		return await fetch(input, { ...init, signal: inner.signal });
	} finally {
		clearTimeout(timer);
	}
}

export function installNativeFetch() {
	if (!isNative() || globalThis.fetch.__fastNews) return;
	const original = globalThis.fetch.bind(globalThis);
	const patched = async (input, init) => {
		const url = resolveApiUrl(input);
		if (url === input) return original(input, init);
		const target =
			input instanceof Request ? await moveRequest(input, url) : url;
		const method = init?.method ?? target.method ?? "GET";
		return method.toUpperCase() === "GET"
			? fetchWithDeadline(original, target, init)
			: original(target, init);
	};
	patched.__fastNews = true;
	globalThis.fetch = patched;
}

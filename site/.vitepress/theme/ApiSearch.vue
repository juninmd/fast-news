<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import { MIN_QUERY, type SearchHit, searchAll } from "./searchApi";

const q = ref("");
const hits = ref<SearchHit[]>([]);
const state = ref<"idle" | "loading" | "done" | "error">("idle");
let timer: ReturnType<typeof setTimeout> | undefined;
let ctrl: AbortController | undefined;

watch(q, (v) => {
	clearTimeout(timer);
	ctrl?.abort();
	if (v.trim().length < MIN_QUERY) {
		state.value = "idle";
		hits.value = [];
		return;
	}
	state.value = "loading";
	timer = setTimeout(async () => {
		ctrl = new AbortController();
		try {
			hits.value = await searchAll(v, ctrl.signal);
			state.value = "done";
		} catch (err) {
			if ((err as Error).name !== "AbortError") state.value = "error";
		}
	}, 350);
});
onBeforeUnmount(() => {
	clearTimeout(timer);
	ctrl?.abort();
});

const when = (iso: string | null) =>
	iso
		? new Date(iso).toLocaleDateString("pt-BR", {
				day: "2-digit",
				month: "short",
			})
		: "";
</script>

<template>
	<div class="api-search">
		<label for="api-q">Buscar em todas as notícias dos últimos 30 dias</label>
		<input id="api-q" v-model="q" type="search" autocomplete="off" placeholder="Ex.: dólar, Bitcoin, G20" />
		<p v-if="state === 'idle'" class="hint">Digite ao menos {{ MIN_QUERY }} letras.</p>
		<p v-else-if="state === 'loading'" role="status">Buscando…</p>
		<p v-else-if="state === 'error'" role="alert">
			A busca completa está indisponível agora. Use a busca do topo para os destaques das edições.
		</p>
		<p v-else-if="!hits.length" role="status">Nada encontrado para “{{ q }}”.</p>
		<ul v-else class="hits">
			<li v-for="h in hits" :key="h.url">
				<a :href="h.url" rel="noopener noreferrer" target="_blank">{{ h.title }}</a>
				<small>{{ h.source }} <template v-if="h.publishedAt">· {{ when(h.publishedAt) }}</template></small>
				<span v-if="h.summary">{{ h.summary }}</span>
			</li>
		</ul>
	</div>
</template>

<style scoped>
.api-search { display: grid; gap: 10px; }
.api-search input { min-height: 48px; padding: 0 14px; border-radius: 12px; border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg-soft); color: var(--vp-c-text-1); font: 16px var(--of-sans); }
.hint { color: var(--vp-c-text-2); }
.hits { list-style: none; padding: 0; margin: 0; display: grid; gap: 14px; }
.hits li { display: grid; gap: 2px; padding-bottom: 12px; border-bottom: 1px solid var(--vp-c-divider); }
.hits a { font: 700 18px/1.3 var(--of-serif); }
.hits small { color: var(--vp-c-text-2); }
</style>

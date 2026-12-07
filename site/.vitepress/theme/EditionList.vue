<script setup lang="ts">
import { withBase } from "vitepress";
import { computed } from "vue";
import { data as editions } from "../editions.data";

const props = defineProps<{ limit?: number; cards?: boolean }>();

const KIND: Record<string, string> = {
	manha: "Manhã",
	meiodia: "Meio-dia",
	tarde: "Tarde",
	noite: "Noite",
	especial: "Especial",
};
const MONTHS = [
	"jan",
	"fev",
	"mar",
	"abr",
	"mai",
	"jun",
	"jul",
	"ago",
	"set",
	"out",
	"nov",
	"dez",
];

const list = computed(() =>
	props.limit ? editions.slice(0, props.limit) : editions,
);

function dayParts(day: string) {
	const [y, m, d] = day.split("-");
	return { d, mon: MONTHS[Number(m) - 1] ?? "", y };
}

// Headline sits in the description; the title only repeats edition and date.
const headline = (e: { description: string; title: string }) =>
	e.description || e.title;
</script>

<template>
	<p v-if="!list.length">Nenhuma edição publicada ainda.</p>
	<ul v-else class="edition-list" :class="{ cards }">
		<li v-for="e in list" :key="e.url">
			<a class="edition-link" :href="withBase(e.url)">
				<span class="edition-date" aria-hidden="true">
					<strong>{{ dayParts(e.day).d }}</strong>
					<small>{{ dayParts(e.day).mon }} {{ dayParts(e.day).y }}</small>
				</span>
				<span class="edition-text">
					<span class="edition-kind">{{ KIND[e.kind] ?? "Edição" }}</span>
					<span class="edition-headline">{{ headline(e) }}</span>
					<span class="sr-only">{{ e.title }}</span>
				</span>
			</a>
		</li>
	</ul>
</template>

<style scoped>
.edition-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.edition-list.cards { grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); }
.edition-list li { margin: 0; }
.edition-link {
	display: flex; gap: 16px; align-items: flex-start; height: 100%; padding: 16px;
	border: 1px solid var(--vp-c-divider); border-radius: 14px; background: var(--vp-c-bg-soft);
	color: inherit; text-decoration: none; min-height: 44px;
	transition: border-color 0.2s, transform 0.2s, box-shadow 0.2s;
}
.edition-link:hover { border-color: var(--vp-c-brand-1); transform: translateY(-2px); box-shadow: var(--vp-shadow-2); }
.edition-link:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
.edition-date {
	flex: none; display: grid; place-items: center; width: 64px; padding: 8px 0; text-align: center;
	border-radius: 10px; background: var(--vp-c-bg); border: 1px solid var(--vp-c-divider);
}
.edition-date strong { font: 700 1.6rem/1 var(--of-serif); color: var(--vp-c-brand-1); }
.edition-date small { font: 600 0.68rem var(--of-sans); text-transform: uppercase; letter-spacing: 0.05em; color: var(--vp-c-text-2); }
.edition-text { display: grid; gap: 4px; min-width: 0; }
.edition-kind { font: 700 0.72rem var(--of-sans); text-transform: uppercase; letter-spacing: 0.1em; color: var(--vp-c-brand-1); }
.edition-headline { font: 600 1.05rem/1.35 var(--of-serif); color: var(--vp-c-text-1); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
@media (prefers-reduced-motion: reduce) { .edition-link { transition: none; } .edition-link:hover { transform: none; } }
</style>

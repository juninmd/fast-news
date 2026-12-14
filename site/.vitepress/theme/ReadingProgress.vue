<script setup lang="ts">
import { useRoute } from "vitepress";
import { computed, nextTick, onMounted, ref, watch } from "vue";
import {
	loadRead,
	nextUnread,
	readSections,
	type Section,
	saveRead,
} from "./reading";

const route = useRoute();
const sections = ref<Section[]>([]);
const read = ref<Set<string>>(new Set());
const open = ref(false);

const isEdition = computed(() => /\/edicoes\/[^/]+$/.test(route.path));
const next = computed(() => nextUnread(sections.value, read.value));

function scan() {
	if (!isEdition.value) {
		sections.value = [];
		return;
	}
	sections.value = readSections(document);
	read.value = loadRead(route.path);
}
function toggle(id: string) {
	const s = new Set(read.value);
	s.has(id) ? s.delete(id) : s.add(id);
	read.value = s;
	saveRead(route.path, s);
}
onMounted(scan);
watch(
	() => route.path,
	() => nextTick(scan),
);
</script>

<template>
	<aside v-if="sections.length" class="reading" aria-label="Progresso de leitura">
		<button type="button" class="reading-head" :aria-expanded="open" aria-controls="reading-list" @click="open = !open">
			<strong>{{ read.size }} de {{ sections.length }} seções lidas</strong>
			<span>{{ open ? "Ocultar" : "Ver seções" }}</span>
		</button>
		<a v-if="next" class="reading-next" :href="`#${next.id}`">Continuar de {{ next.name }}<template v-if="next.count"> ({{ next.count }})</template></a>
		<p v-else class="reading-next">Edição lida.</p>
		<ul v-show="open" id="reading-list">
			<li v-for="s in sections" :key="s.id" :class="{ done: read.has(s.id) }">
				<a :href="`#${s.id}`">{{ s.name }} <small v-if="s.count">{{ s.count }}</small></a>
				<button type="button" :aria-pressed="read.has(s.id)" @click="toggle(s.id)">
					{{ read.has(s.id) ? "Lida" : "Marcar lida" }}
				</button>
			</li>
		</ul>
	</aside>
</template>

<style scoped>
.reading { margin: 0 0 20px; padding: 10px 12px; border: 1px solid var(--vp-c-divider); border-radius: 14px; background: var(--vp-c-bg-soft); font: 14px var(--of-sans); }
.reading-head { display: flex; justify-content: space-between; gap: 8px; width: 100%; min-height: 44px; padding: 0; border: 0; background: none; color: var(--vp-c-text-1); cursor: pointer; text-align: left; }
.reading-head span, .reading-next { display: block; margin: 0; color: var(--vp-c-brand-1); font-weight: 600; }
.reading ul { list-style: none; margin: 8px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 6px; }
.reading li { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 44px; padding: 0 10px; border: 1px solid var(--vp-c-divider); border-radius: 10px; }
.reading li.done a { text-decoration: line-through; color: var(--vp-c-text-2); }
.reading li button { min-height: 36px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg); color: var(--vp-c-text-1); font: 600 12px var(--of-sans); cursor: pointer; }
.reading li button[aria-pressed="true"] { background: var(--vp-c-brand-soft); border-color: var(--vp-c-brand-1); }
@media (pointer: coarse) { .reading li button { min-height: 44px; } }
</style>

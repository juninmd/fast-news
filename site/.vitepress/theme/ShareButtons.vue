<script setup lang="ts">
import { useRoute } from "vitepress";
import { nextTick, onMounted, ref, watch } from "vue";
import { shareStory, storyUrl } from "./share";

const route = useRoute();
const note = ref("");

function decorate() {
	if (!route.path.includes("/edicoes/")) return;
	for (const h of document.querySelectorAll<HTMLHeadingElement>(
		".vp-doc h3[id]",
	)) {
		if (h.querySelector(".share-btn")) continue;
		const b = document.createElement("button");
		b.type = "button";
		b.className = "share-btn";
		b.textContent = "Compartilhar";
		b.setAttribute(
			"aria-label",
			`Compartilhar: ${h.textContent?.replace("​", "").trim()}`,
		);
		b.dataset["id"] = h.id;
		h.append(b);
	}
}

async function onClick(e: Event) {
	const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".share-btn");
	if (!b?.dataset["id"]) return;
	const title =
		b.parentElement?.firstChild?.textContent?.trim() || document.title;
	const r = await shareStory(storyUrl(location.href, b.dataset["id"]), title);
	note.value =
		r === "copied"
			? "Link copiado."
			: r === "failed"
				? "Não foi possível compartilhar."
				: "";
}

onMounted(() => {
	document.addEventListener("click", onClick);
	decorate();
});
watch(
	() => route.path,
	() => nextTick(decorate),
);
</script>

<template><span class="sr-only" role="status">{{ note }}</span></template>

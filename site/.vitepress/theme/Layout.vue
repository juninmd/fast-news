<script setup lang="ts">
import { withBase } from "vitepress";
import DefaultTheme from "vitepress/theme";
import EditionList from "./EditionList.vue";
import PwaControls from "./PwaControls.vue";
import ReadingProgress from "./ReadingProgress.vue";
import ShareButtons from "./ShareButtons.vue";

const { Layout } = DefaultTheme;
</script>

<template>
	<Layout>
		<template #nav-bar-content-after><PwaControls /></template>
		<template #doc-before><ReadingProgress /></template>
		<template #layout-bottom><ShareButtons /></template>
		<template #home-hero-after>
			<section class="of-latest" aria-labelledby="of-latest-title">
				<h2 id="of-latest-title">Últimas edições</h2>
				<EditionList :limit="6" cards />
				<p class="of-more"><a :href="withBase('/arquivo')">Ver todo o arquivo →</a></p>
			</section>
		</template>
	</Layout>
</template>

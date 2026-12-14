<script setup lang="ts">
import { onMounted, ref } from "vue";
import {
	loadFilters,
	parseKeywords,
	SECTION_OPTIONS,
	saveFilters,
} from "./filters";
import {
	disablePush,
	enablePush,
	type PushState,
	readPushState,
	updatePushFilters,
} from "./push";

interface InstallEvent extends Event {
	prompt(): Promise<void>;
}

const state = ref<PushState>("loading");
const busy = ref(false);
const installEvent = ref<InstallEvent | null>(null);
const note = ref("");
const panel = ref(false);
const sections = ref<string[]>([]);
const keywords = ref("");

onMounted(() => {
	const saved = loadFilters();
	sections.value = saved.sections;
	keywords.value = saved.keywords.join(", ");
	window.addEventListener("beforeinstallprompt", (e) => {
		e.preventDefault();
		installEvent.value = e as InstallEvent;
	});
	window.addEventListener("appinstalled", () => {
		installEvent.value = null;
	});
	readPushState()
		.then((s) => {
			state.value = s;
		})
		.catch(() => {
			state.value = "unsupported";
		});
});

async function toggle() {
	busy.value = true;
	note.value = "";
	try {
		state.value =
			state.value === "on"
				? await disablePush()
				: await enablePush(currentFilters());
		if (state.value === "denied")
			note.value = "Notificações bloqueadas no navegador.";
	} catch {
		note.value = "Não foi possível alterar. Tente de novo.";
	} finally {
		busy.value = false;
	}
}

function currentFilters() {
	const f = {
		sections: sections.value,
		keywords: parseKeywords(keywords.value),
	};
	return f.sections.length || f.keywords.length ? f : null;
}

async function saveTopics() {
	busy.value = true;
	note.value = "";
	const f = {
		sections: sections.value,
		keywords: parseKeywords(keywords.value),
	};
	try {
		await updatePushFilters(f);
		saveFilters(f);
		note.value = currentFilters()
			? "Avisos filtrados. Você só recebe o que combina."
			: "Sem filtro: você recebe todas as edições.";
		panel.value = false;
	} catch {
		note.value = "Não foi possível salvar os assuntos.";
	} finally {
		busy.value = false;
	}
}

async function install() {
	await installEvent.value?.prompt();
	installEvent.value = null;
}

const canNotify = () =>
	!["loading", "unsupported", "unconfigured"].includes(state.value);
</script>

<template>
	<div class="pwa-controls">
		<button v-if="installEvent" type="button" class="pwa-btn" @click="install">
			Instalar
		</button>
		<button
			v-if="canNotify()"
			type="button"
			class="pwa-btn"
			:class="{ on: state === 'on' }"
			:aria-pressed="state === 'on'"
			:disabled="busy || state === 'denied'"
			:title="note || 'Avisar quando sair uma nova edição'"
			@click="toggle"
		>
			<span aria-hidden="true">{{ state === "on" ? "🔔" : "🔕" }}</span>
			{{ state === "on" ? "Avisos ligados" : "Receber avisos" }}
		</button>
		<button
			v-if="state === 'on'"
			type="button"
			class="pwa-btn"
			:aria-expanded="panel"
			aria-controls="pwa-topics"
			@click="panel = !panel"
		>
			Assuntos
		</button>
		<form v-if="panel" id="pwa-topics" class="pwa-panel" @submit.prevent="saveTopics">
			<fieldset>
				<legend>Avisar quando a edição tiver…</legend>
				<label v-for="s in SECTION_OPTIONS" :key="s" class="pwa-opt">
					<input v-model="sections" type="checkbox" :value="s" /> {{ s }}
				</label>
			</fieldset>
			<label class="pwa-kw">Ou estas palavras (separadas por vírgula)
				<input v-model="keywords" type="text" maxlength="200" placeholder="bitcoin, dólar" />
			</label>
			<p class="pwa-hint">Sem nada marcado, você recebe todas as edições.</p>
			<button type="submit" class="pwa-btn on" :disabled="busy">Salvar</button>
		</form>
		<span class="sr-only" role="status">{{ note }}</span>
	</div>
</template>

<style scoped>
.pwa-controls { position: relative; display: flex; gap: 8px; align-items: center; margin-inline: 12px; }
.pwa-btn {
	min-height: 36px; padding: 0 14px; border-radius: 999px; cursor: pointer;
	border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg-soft);
	color: var(--vp-c-text-1); font: 600 13px var(--of-sans); white-space: nowrap;
}
.pwa-btn:hover:not(:disabled) { border-color: var(--vp-c-brand-1); color: var(--vp-c-brand-1); }
.pwa-btn.on { background: var(--vp-c-brand-soft); border-color: var(--vp-c-brand-1); }
.pwa-btn:disabled { opacity: 0.6; cursor: not-allowed; }
.pwa-panel {
	position: absolute; top: calc(var(--vp-nav-height) - 4px); right: 12px; z-index: 40;
	width: min(340px, calc(100vw - 24px)); max-height: 70vh; overflow-y: auto; padding: 14px;
	border: 1px solid var(--vp-c-divider); border-radius: 14px; background: var(--vp-c-bg-soft);
	box-shadow: 0 12px 32px rgb(0 0 0 / 0.25); font: 14px var(--of-sans);
}
.pwa-panel fieldset { border: 0; margin: 0 0 10px; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 0 8px; }
.pwa-panel legend { font-weight: 700; margin-bottom: 6px; grid-column: 1 / -1; }
.pwa-opt { display: flex; align-items: center; gap: 8px; min-height: 44px; }
.pwa-opt input { width: 20px; height: 20px; }
.pwa-kw { display: grid; gap: 4px; font-weight: 600; }
.pwa-kw input { min-height: 44px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg); color: var(--vp-c-text-1); font: 14px var(--of-sans); }
.pwa-hint { color: var(--vp-c-text-2); margin: 8px 0; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
@media (max-width: 767px) { .pwa-controls { margin-inline: 0 8px; } .pwa-btn { padding: 0 10px; } }
</style>

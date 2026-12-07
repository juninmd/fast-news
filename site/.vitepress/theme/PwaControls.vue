<script setup lang="ts">
import { onMounted, ref } from "vue";
import { disablePush, enablePush, type PushState, readPushState } from "./push";

interface InstallEvent extends Event {
	prompt(): Promise<void>;
}

const state = ref<PushState>("loading");
const busy = ref(false);
const installEvent = ref<InstallEvent | null>(null);
const note = ref("");

onMounted(() => {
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
			state.value === "on" ? await disablePush() : await enablePush();
		if (state.value === "denied")
			note.value = "Notificações bloqueadas no navegador.";
	} catch {
		note.value = "Não foi possível alterar. Tente de novo.";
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
		<span class="sr-only" role="status">{{ note }}</span>
	</div>
</template>

<style scoped>
.pwa-controls { display: flex; gap: 8px; align-items: center; margin-inline: 12px; }
.pwa-btn {
	min-height: 36px; padding: 0 14px; border-radius: 999px; cursor: pointer;
	border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg-soft);
	color: var(--vp-c-text-1); font: 600 13px var(--of-sans); white-space: nowrap;
}
.pwa-btn:hover:not(:disabled) { border-color: var(--vp-c-brand-1); color: var(--vp-c-brand-1); }
.pwa-btn.on { background: var(--vp-c-brand-soft); border-color: var(--vp-c-brand-1); }
.pwa-btn:disabled { opacity: 0.6; cursor: not-allowed; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
@media (max-width: 767px) { .pwa-controls { margin-inline: 0 8px; } .pwa-btn { padding: 0 10px; } }
</style>

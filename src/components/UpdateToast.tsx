import { useToast } from "@juninmd/sonido";
import { useEffect } from "react";
import { SW_UPDATE_EVENT } from "../registerSW";

/** New service worker waiting: let the user pick when to reload, on phone or desktop. */
export function UpdateToast() {
	const pushToast = useToast();
	useEffect(() => {
		const onUpdate = (e: Event) => {
			const { applyUpdate } = (e as CustomEvent<{ applyUpdate: () => void }>)
				.detail;
			pushToast({
				title: "Nova versão disponível",
				tone: "info",
				duration: 0,
				action: { label: "Atualizar", onClick: applyUpdate },
			});
		};
		window.addEventListener(SW_UPDATE_EVENT, onUpdate);
		return () => window.removeEventListener(SW_UPDATE_EVENT, onUpdate);
	}, [pushToast]);
	return null;
}

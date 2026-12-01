import { usePushNotifications } from "../../hooks/usePushNotifications";
import type { PushState } from "../../lib/webPush";
import { Switch } from "./Switch";

const HINTS: Partial<Record<PushState, string>> = {
	denied: "Bloqueadas no navegador. Libere nas permissões do site.",
	unconfigured: "Indisponível: o servidor não tem Web Push configurado.",
};

export function PushToggle() {
	const { state, busy, error, toggle } = usePushNotifications();
	if (state === "loading" || state === "unsupported") return null;
	const disabled = busy || state === "denied" || state === "unconfigured";
	return (
		<div className="space-y-1">
			<fieldset disabled={disabled} className="contents">
				<Switch
					id="pulso-push"
					label="Notificações de destaques"
					checked={state === "on"}
					onChange={toggle}
				/>
			</fieldset>
			{(HINTS[state] || error) && (
				<p role="status" className="text-xs text-text-muted">
					{HINTS[state] ?? error}
				</p>
			)}
		</div>
	);
}

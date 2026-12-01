import { useCallback, useEffect, useState } from "react";
import {
	disablePush,
	enablePush,
	type PushState,
	readPushState,
} from "../lib/webPush";

export function usePushNotifications() {
	const [state, setState] = useState<PushState>("loading");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let alive = true;
		readPushState()
			.then((s) => alive && setState(s))
			.catch(() => alive && setState("unsupported"));
		return () => {
			alive = false;
		};
	}, []);

	const toggle = useCallback(async (on: boolean) => {
		setBusy(true);
		setError(null);
		try {
			setState(on ? await enablePush() : await disablePush());
		} catch {
			setError("Não foi possível alterar as notificações. Tente de novo.");
		} finally {
			setBusy(false);
		}
	}, []);

	return { state, busy, error, toggle };
}

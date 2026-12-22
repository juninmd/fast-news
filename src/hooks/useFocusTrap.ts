import type { KeyboardEvent, RefObject } from "react";
import { useCallback } from "react";

const FOCUSABLE =
	'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, video[controls], [tabindex]:not([tabindex="-1"])';

/** Tab and Shift+Tab cycle inside an aria-modal dialog instead of reaching the page behind it. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>) {
	return useCallback(
		(e: KeyboardEvent) => {
			const root = ref.current;
			if (e.key !== "Tab" || !root) return;
			const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
			const first = items[0];
			const last = items[items.length - 1];
			if (!first || !last) return;
			const at = document.activeElement;
			if (e.shiftKey && (at === first || at === root)) {
				e.preventDefault();
				last.focus();
			} else if (!e.shiftKey && at === last) {
				e.preventDefault();
				first.focus();
			}
		},
		[ref],
	);
}

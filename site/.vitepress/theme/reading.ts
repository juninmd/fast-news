export interface Section {
	id: string;
	name: string;
	count: number;
}

const PREFIX = "ofio:read:";
const MAX_EDITIONS_KEPT = 30;

/** H2 sections of an edition with how many H3 stories each holds. */
export function readSections(root: ParentNode): Section[] {
	const out: Section[] = [];
	for (const el of root.querySelectorAll(".vp-doc h2[id], .vp-doc h3[id]")) {
		if (el.tagName === "H2") {
			const name = (el.firstChild?.textContent ?? "").trim();
			if (name) out.push({ id: el.id, name, count: 0 });
		} else if (out.length) out[out.length - 1]!.count++;
	}
	return out;
}

export function nextUnread(
	sections: Section[],
	read: ReadonlySet<string>,
): Section | undefined {
	return sections.find((s) => !read.has(s.id));
}

export function loadRead(
	path: string,
	storage: Pick<Storage, "getItem"> | undefined = safeStorage(),
): Set<string> {
	try {
		const v: unknown = JSON.parse(storage?.getItem(PREFIX + path) ?? "[]");
		return new Set(
			Array.isArray(v)
				? v.filter((x): x is string => typeof x === "string")
				: [],
		);
	} catch {
		return new Set();
	}
}

export function saveRead(
	path: string,
	read: ReadonlySet<string>,
	storage: Storage | undefined = safeStorage(),
): void {
	if (!storage) return;
	try {
		storage.setItem(PREFIX + path, JSON.stringify([...read]));
		prune(storage);
	} catch {
		// Storage full or blocked: progress just is not remembered.
	}
}

/** Old editions never come back, so keep only the most recent ones. */
function prune(storage: Storage): void {
	const keys: string[] = [];
	for (let i = 0; i < storage.length; i++) {
		const k = storage.key(i);
		if (k?.startsWith(PREFIX)) keys.push(k);
	}
	keys.sort().reverse();
	for (const k of keys.slice(MAX_EDITIONS_KEPT)) storage.removeItem(k);
}

function safeStorage(): Storage | undefined {
	try {
		return typeof localStorage === "undefined" ? undefined : localStorage;
	} catch {
		return undefined;
	}
}

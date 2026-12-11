import type { CatalogEntry, CatalogSource, PluginSource } from "../../../core/plugins/types";

export interface Pending {
	source: PluginSource;
	entry: CatalogEntry;
}

/** Only compatible updates of plugins installed from the same source. */
export function collectUpdates(catalog: CatalogSource[]): Pending[] {
	const seen = new Set<string>();
	const updates: Pending[] = [];
	for (const { source, plugins, error } of catalog) {
		if (error) continue;
		for (const entry of plugins) {
			if (!entry.update || !entry.installed || !entry.compatible || seen.has(entry.id)) continue;
			seen.add(entry.id);
			updates.push({ source, entry });
		}
	}
	return updates;
}

export function updateArgs({ source, entry }: Pending) {
	return {
		source: source.id,
		id: entry.id,
		approved: entry.permissions,
		reviewed: {
			installedVersion: entry.installed,
			version: entry.version,
			sha256: entry.sha256,
			persistent: !!entry.persistent,
		},
	};
}

/** Finish independent updates even when a download or installation fails. */
export async function runUpdates(
	updates: Pending[],
	install: (item: Pending) => Promise<unknown>,
	progress: (done: number) => void,
) {
	const failures: { item: Pending; error: string }[] = [];
	let done = 0;
	for (const item of updates) {
		try {
			await install(item);
		} catch (error) {
			failures.push({ item, error: error instanceof Error ? error.message : String(error) });
		}
		progress(++done);
	}
	return failures;
}

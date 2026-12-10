import type { Appearance } from "../../core/appearance";
import type { IslandMode, ModuleEntry } from "../../core/types";

/** The CaseyCZ timer already exposes its live value through SDK 1.0.
 * Reuse that view rather than introducing a second timer or polling storage.
 */
export function activityClockTimer(
	entries: ModuleEntry[],
	mode: IslandMode,
	look: Pick<Appearance, "activityClock">,
): ModuleEntry | undefined {
	if (mode !== "compact" || !look.activityClock) return undefined;
	return entries.find(
		(entry) =>
			entry.module.plugin?.plugin.id === "caseycz-timer" &&
			entry.module.plugin.def.id === "main" &&
			entry.view.active &&
			entry.view.compact !== undefined &&
			entry.view.compact.right != null,
	);
}

/** Clamp the requested viewport. Geometry adds the chrome and caps the outer island. */
export function panelHeight(value: unknown): number | undefined {
	if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
	return Math.max(120, Math.min(560, Math.ceil(value)));
}

/** Leave room for the tab bar and animation inside the 560px island cap. */
export function panelHeight(value: unknown): number | undefined {
	if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
	return Math.max(120, Math.min(510, Math.ceil(value)));
}

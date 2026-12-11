import { expect, test } from "bun:test";
import { panelHeight } from "./panelHeight";

test("rejects malformed panel sizes and clamps finite heights", () => {
	expect(panelHeight("300")).toBeUndefined();
	expect(panelHeight(Infinity)).toBeUndefined();
	expect(panelHeight(NaN)).toBeUndefined();
	expect(panelHeight(-50)).toBe(120);
	expect(panelHeight(222.1)).toBe(223);
	expect(panelHeight(9000)).toBe(510);
});

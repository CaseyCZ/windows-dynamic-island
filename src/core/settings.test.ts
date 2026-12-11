import { describe, expect, test } from "bun:test";
import { clockPosition } from "./appearance";
import { appearanceSettings, openTrigger, readSetting } from "./settings";

describe("openTrigger", () => {
	test("defaults to hover", () => {
		expect(openTrigger({})).toBe("hover");
	});

	test("keeps the old 'Expand on hover' switch turned off as click", () => {
		expect(openTrigger({ "island.expandOnHover": false })).toBe("click");
		expect(openTrigger({ "island.expandOnHover": true })).toBe("hover");
	});

	test("the new setting wins over the old switch", () => {
		expect(openTrigger({ "island.expandOnHover": false, "island.openOn": "hover" })).toBe("hover");
		expect(openTrigger({ "island.openOn": "click" })).toBe("click");
	});
});

describe("activity clock settings", () => {
	test("opt-in with a centered default", () => {
		expect(readSetting({}, appearanceSettings.activityClock)).toBe(false);
		expect(readSetting({}, appearanceSettings.clockPosition)).toBe("center");
	});

	test("unknown positions fall back to center", () => {
		expect(clockPosition("left")).toBe("left");
		expect(clockPosition("right")).toBe("right");
		expect(clockPosition("center")).toBe("center");
		expect(clockPosition("invalid")).toBe("center");
		expect(clockPosition(null)).toBe("center");
	});
});

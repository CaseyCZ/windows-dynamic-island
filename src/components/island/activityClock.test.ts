import { describe, expect, test } from "bun:test";
import type { ModuleEntry } from "../../core/types";
import { activityClockTimer } from "./activityClock";

const timer = {
	module: { id: "plugin:caseycz-timer:main", plugin: { plugin: { id: "caseycz-timer" }, def: { id: "main" } } },
	view: { active: true, compact: { right: "04:59" } },
} as unknown as ModuleEntry;
const other = {
	module: { id: "music" },
	view: { active: true, compact: { right: "01:20" } },
} as unknown as ModuleEntry;

describe("activity clock replacement", () => {
	test("reuses the running timer even alongside music", () => {
		expect(activityClockTimer([other, timer], "compact", { activityClock: true })).toBe(timer);
	});
	test("does not replace the clock while paused, disabled, or expanded", () => {
		expect(
			activityClockTimer([{ ...timer, view: { ...timer.view, active: false } }], "compact", { activityClock: true }),
		).toBeUndefined();
		expect(activityClockTimer([timer], "compact", { activityClock: false })).toBeUndefined();
		expect(activityClockTimer([timer], "expanded", { activityClock: true })).toBeUndefined();
		expect(activityClockTimer([other], "compact", { activityClock: true })).toBeUndefined();
	});
});

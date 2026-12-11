import { describe, expect, test } from "bun:test";
import type { Appearance } from "../../core/appearance";
import { musicLayout } from "../../core/musicLayout";
import { geometry, MAX_HEIGHT, pluginPanelChrome, shiftY, variantOf } from "./geometry";

const look = { style: "dynamic" } as Appearance;
const v = variantOf(look);

describe("geometry", () => {
	test("expanded island keeps the module's size plus the tab bar", () => {
		expect(geometry(v, look, "expanded", { width: 620, height: 300 }, undefined).height).toBe(300 + v.tabBar);
	});

	test("a module taller than the window is clamped so its corners stay visible", () => {
		// AI Agents with several agents, the usage chart and four sessions asks for 464 + tab bar.
		const g = geometry(v, look, "expanded", { width: 620, height: 900 }, undefined);
		expect(g.height).toBe(MAX_HEIGHT);
	});

	test("peek has no tab bar and is clamped too", () => {
		expect(geometry(v, look, "peek", { width: 560, height: 200 }, undefined).height).toBe(200);
		expect(geometry(v, look, "peek", { width: 560, height: 900 }, undefined).height).toBe(MAX_HEIGHT);
	});
});

describe("plugin viewport", () => {
	test("reserves all chrome for top tabs, bottom tabs and peeks", () => {
		const size = { width: 560, height: 220 };
		const win = { style: "windows", tabsPosition: "bottom" } as Appearance;
		for (const [variant, appearance, mode, chrome] of [
			[v, look, "expanded", 72],
			[variantOf(win), win, "expanded", 60],
			[v, look, "peek", 32],
		] as const) {
			expect(pluginPanelChrome(variant, mode)).toBe(chrome);
			expect(geometry(variant, appearance, mode, size, undefined, true).height).toBe(size.height + chrome);
		}
	});

	test("large panels are limited to the shell cap and can scroll in the iframe", () => {
		expect(geometry(v, look, "expanded", { width: 560, height: 900 }, undefined, true).height).toBe(MAX_HEIGHT);
	});
});

describe("activity clock", () => {
	const compact = { view: { compact: { width: 340 } } } as NonNullable<Parameters<typeof geometry>[4]>;
	test("disabled preserves the original compact width", () => {
		expect(geometry(v, { ...look, activityClock: false }, "compact", undefined, compact).width).toBe(340);
	});
	test("clock placement does not change the compact width", () => {
		for (const position of ["left", "center", "right"] as const) {
			const enabled = { ...look, activityClock: true, clockPosition: position };
			expect(geometry(v, enabled, "compact", undefined, compact).width).toBe(448);
			expect(geometry(v, enabled, "expanded", { width: 560, height: 200 }, compact).width).toBe(560);
		}
	});
});

describe("music size", () => {
	const music = { module: { id: "music" }, view: { compact: { width: 340 } } } as NonNullable<
		Parameters<typeof geometry>[4]
	>;
	test("mini changes only compact music geometry", () => {
		const mini = {
			...look,
			activityClock: true,
			musicLayout: musicLayout({ "appearance.musicSize": "mini", "appearance.activityClock": true }),
		};
		const compact = geometry(v, mini, "compact", undefined, music);
		expect(compact.width).toBe(240);
		expect(compact.height).toBe(28);
		expect(geometry(v, mini, "expanded", { width: 560, height: 176 }, music).width).toBe(560);
		expect(geometry(v, mini, "idle", undefined, music)).toEqual(v.idle);
	});
});

describe("placement", () => {
	const windows = { style: "windows", tabsPosition: "bottom", idleClock: true } as Appearance;
	const docked = variantOf(windows, { taskbar: true, band: 48 });

	test("in the taskbar the compact island is centered in the band", () => {
		expect(docked.docked).toBe(true);
		expect(docked.edge * 2 + docked.compact.height).toBe(48);
		const compact = geometry(docked, windows, "compact", undefined, undefined);
		expect(shiftY(docked, compact, "compact")).toBe(0);
	});

	test("a shorter resting pill stays centered in the band too", () => {
		const idle = geometry(docked, windows, "idle", undefined, undefined);
		const bottomGap = docked.edge - shiftY(docked, idle, "idle");
		expect(bottomGap * 2 + idle.height).toBe(48);
	});

	test("the open island grows upward from the band, not down off the screen", () => {
		const big = geometry(docked, windows, "expanded", { width: 560, height: 300 }, undefined);
		expect(shiftY(docked, big, "expanded")).toBe(0);
	});

	test("hiding slides toward the screen edge the island sits on", () => {
		const g = geometry(docked, windows, "hidden", undefined, undefined);
		expect(shiftY(docked, g, "hidden")).toBeGreaterThan(0);
		const top = variantOf(windows);
		expect(shiftY(top, geometry(top, windows, "hidden", undefined, undefined), "hidden")).toBeLessThan(0);
	});

	test("tucked, the island is a thin sliver hugging the top edge", () => {
		const top = variantOf(windows);
		const g = geometry(top, windows, "tucked", undefined, undefined);
		expect(g.height).toBeLessThan(10);
		expect(top.edge + shiftY(top, g, "tucked")).toBe(2);
		// The notch already hangs from the edge.
		expect(shiftY(v, geometry(v, look, "tucked", undefined, undefined), "tucked")).toBe(0);
	});
});

import { describe, expect, test } from "bun:test";
import { musicLayout } from "./musicLayout";

describe("music layout", () => {
	test("standard keeps the previous size", () => {
		expect(musicLayout({}).width).toBe(340);
		expect(musicLayout({ "appearance.activityClock": true }).width).toBe(448);
		expect(musicLayout({}).height).toBe(38);
	});
	test("mini keeps elapsed time and artwork without track text", () => {
		const mini = musicLayout({ "appearance.musicSize": "mini", "appearance.activityClock": true });
		expect(mini.width).toBe(240);
		expect(mini.height).toBe(28);
		expect(mini.elapsed).toBe(true);
		expect(mini.art).toBe(18);
		expect(mini.title).toBe(false);
		expect(mini.artist).toBe(false);
	});
	test("clock position never changes any preset or custom width", () => {
		for (const size of ["mini", "compact", "standard", "custom"]) {
			const layouts = ["left", "center", "right"].map((position) =>
				musicLayout({
					"appearance.musicSize": size,
					"appearance.activityClock": true,
					"appearance.clockPosition": position,
				}),
			);
			expect(layouts[0]).toEqual(layouts[1]);
			expect(layouts[1]).toEqual(layouts[2]);
		}
	});
	test("custom settings are bounded and invalid values fall back safely", () => {
		const custom = musicLayout({
			"appearance.musicSize": "custom",
			"appearance.activityClock": true,
			"appearance.musicWidth": 100,
			"appearance.musicHeight": 20,
			"appearance.musicFont": 100,
			"appearance.musicArtwork": 100,
			"appearance.musicClockFont": Number.NaN,
			"appearance.musicTitle": false,
			"appearance.musicArtist": false,
			"appearance.musicElapsed": true,
		});
		expect(custom.width).toBe(280);
		expect(custom.height).toBe(28);
		expect(custom.font).toBe(12);
		expect(custom.art).toBe(20);
		expect(custom.clock).toBe(13);
		expect(custom.title).toBe(false);
		expect(custom.artist).toBe(false);
		expect(custom.elapsed).toBe(true);
		expect(musicLayout({ "appearance.musicSize": "bad" }).size).toBe("standard");
	});
});

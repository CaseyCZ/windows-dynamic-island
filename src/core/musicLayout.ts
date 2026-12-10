import { appearanceSettings, type MusicSize, musicLayoutSettings, readSetting, type Values } from "./settings";

export interface MusicLayout {
	size: MusicSize;
	width: number;
	height: number;
	font: number;
	clock: number;
	art: number;
	title: boolean;
	artist: boolean;
	elapsed: boolean;
}

export function musicSize(value: unknown): MusicSize {
	return value === "mini" || value === "compact" || value === "custom" ? value : "standard";
}

function bounded(value: unknown, min: number, max: number, fallback: number): number {
	return typeof value === "number" && Number.isFinite(value)
		? Math.min(max, Math.max(min, Math.round(value)))
		: fallback;
}

/** Width is independent of clock position. Keep the visualizer and elapsed time room in every preset. */
export function musicLayout(values: Values): MusicLayout {
	const size = musicSize(readSetting(values, musicLayoutSettings.size));
	const hasClock = readSetting(values, appearanceSettings.activityClock) === true;
	if (size === "standard") {
		return {
			size,
			width: hasClock ? 448 : 340,
			height: 38,
			font: 12.5,
			clock: 14,
			art: 24,
			title: true,
			artist: true,
			elapsed: true,
		};
	}
	if (size === "mini") {
		return {
			size,
			width: hasClock ? 240 : 190,
			height: 28,
			font: 10,
			clock: 12,
			art: 18,
			title: false,
			artist: false,
			elapsed: true,
		};
	}
	if (size === "compact") {
		return {
			size,
			width: hasClock ? 310 : 250,
			height: 34,
			font: 11,
			clock: 13,
			art: 20,
			title: true,
			artist: true,
			elapsed: true,
		};
	}
	const height = bounded(readSetting(values, musicLayoutSettings.height), 28, 48, 32);
	return {
		size,
		width: bounded(readSetting(values, musicLayoutSettings.width), hasClock ? 280 : 190, 600, 310),
		height,
		font: bounded(readSetting(values, musicLayoutSettings.font), 10, Math.min(16, Math.floor((height - 4) / 2)), 12),
		clock: bounded(readSetting(values, musicLayoutSettings.clock), 10, 16, 13),
		art: bounded(readSetting(values, musicLayoutSettings.art), 14, Math.min(32, height - 8), 20),
		title: readSetting(values, musicLayoutSettings.title) !== false,
		artist: readSetting(values, musicLayoutSettings.artist) !== false,
		elapsed: readSetting(values, musicLayoutSettings.elapsed) !== false,
	};
}

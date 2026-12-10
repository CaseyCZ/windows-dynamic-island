import { describe, expect, test } from "bun:test";
import type { CatalogEntry, CatalogSource } from "../../../core/plugins/types";
import { collectUpdates, runUpdates, updateArgs } from "./updatePlan";

const source = { id: "test", label: "Test", indexUrl: "https://example.com/index.json" };
const entry: CatalogEntry = {
	id: "one",
	name: "One",
	version: "1.1.0",
	sdk: "1.0",
	permissions: ["clipboard:write"],
	package: "https://example.com/one.zip",
	sha256: "abc",
	installed: "1.0.0",
	update: true,
	compatible: true,
};

describe("bulk plugin updates", () => {
	test("excludes new, incompatible, current, duplicate and failed-source entries", () => {
		const catalog: CatalogSource[] = [
			{
				source,
				name: null,
				error: null,
				plugins: [
					entry,
					entry,
					{ ...entry, id: "new", installed: null },
					{ ...entry, id: "incompatible", compatible: false },
					{ ...entry, id: "current", update: false },
				],
			},
			{ source, name: null, error: "offline", plugins: [{ ...entry, id: "offline" }] },
		];
		expect(collectUpdates(catalog)).toEqual([{ source, entry }]);
	});
	test("keeps the approved package and permissions bound to each plugin", () => {
		expect(updateArgs({ source, entry })).toEqual({
			source: source.id,
			id: "one",
			approved: ["clipboard:write"],
			reviewed: { installedVersion: "1.0.0", version: "1.1.0", sha256: "abc", persistent: false },
		});
	});
	test("continues after failure and reports each completed attempt", async () => {
		const updates = [
			{ source, entry },
			{ source, entry: { ...entry, id: "two" } },
		];
		const attempts: string[] = [];
		const progress: number[] = [];
		const failures = await runUpdates(
			updates,
			async ({ entry }) => {
				attempts.push(entry.id);
				if (entry.id === "one") throw new Error("offline");
			},
			(done) => progress.push(done),
		);
		expect(attempts).toEqual(["one", "two"]);
		expect(progress).toEqual([1, 2]);
		expect(failures).toEqual([{ item: updates[0], error: "offline" }]);
	});
});

import { describe, expect, it } from "vitest";

import { compareCodeUnits } from "@/shared/lib/compare-code-units";

describe("compareCodeUnits", () => {
	it("puts uppercase before lowercase like the default sort", () => {
		expect(["b", "_x", "a", "B"].sort(compareCodeUnits)).toEqual([
			"B",
			"_x",
			"a",
			"b",
		]);
	});

	it("sorts numeric strings by code unit, not by value", () => {
		expect(["10", "9", "1"].sort(compareCodeUnits)).toEqual(["1", "10", "9"]);
	});

	it("returns 0 for equal strings", () => {
		expect(compareCodeUnits("id-1", "id-1")).toBe(0);
	});

	it("matches the default sort for uuids, Vietnamese and astral characters", () => {
		const values = [
			"f47ac10b-58cc-4372-a567-0e02b2c3d479",
			"0e02b2c3-a567-4372-58cc-f47ac10bd479",
			"ă",
			"Đ",
			"😀",
			"é",
			"",
			"Z",
		];
		expect([...values].sort(compareCodeUnits)).toEqual([...values].sort());
	});
});

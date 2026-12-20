import { describe, expect, it } from "vitest";

import { suggestedLimitAmounts } from "@/features/workspace-billing/lib/plan-limit";

describe("suggestedLimitAmounts", () => {
	it("returns 1.5x rounded up, 2x and 3x of the current limit", () => {
		expect(suggestedLimitAmounts(100)).toEqual([150, 200, 300]);
		expect(suggestedLimitAmounts(25)).toEqual([38, 50, 75]);
	});

	it("drops duplicates so every amount is above a small limit", () => {
		expect(suggestedLimitAmounts(1)).toEqual([2, 3]);
	});

	it("returns nothing when there is no limit to raise", () => {
		expect(suggestedLimitAmounts(0)).toEqual([]);
	});
});

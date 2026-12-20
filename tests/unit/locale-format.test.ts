import { describe, expect, it } from "vitest";

import { formatVnd } from "@/shared/lib/currency";
import {
	formatCompactNumber,
	formatDate,
	formatRating,
} from "@/shared/lib/locale-format";

const normalize = (value: string) => value.replace(/ /g, " ");

describe("locale formats", () => {
	it("formats money by locale", () => {
		expect(normalize(formatVnd(99000, "vi"))).toBe("99.000 ₫");
		expect(formatVnd(99000, "en")).toBe("₫99,000");
	});

	it("formats dates by locale and rejects invalid ones", () => {
		const date = new Date(2026, 10, 29, 12);
		expect(formatDate(date, "en")).toBe("Nov 29, 2026");
		expect(formatDate(date, "en", "long")).toBe("November 29, 2026");
		expect(formatDate(date, "vi")).toContain("29 thg 11, 2026");
		expect(() => formatDate("not a date", "vi")).toThrow(RangeError);
	});

	it("formats numbers by locale", () => {
		expect(formatRating(4.5, "en")).toBe("4.5");
		expect(formatRating(4.5, "vi")).toBe("4,5");
		expect(formatCompactNumber(1200, "en")).toBe("1.2K");
		expect(normalize(formatCompactNumber(1200, "vi"))).toBe("1,2 N");
	});
});

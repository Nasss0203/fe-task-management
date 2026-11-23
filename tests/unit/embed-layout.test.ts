import { describe, expect, it } from "vitest";

import { getEmbedLayout } from "@/entities/page-block/lib/embed-layout";

describe("getEmbedLayout", () => {
	it("keeps the provider height at full width by default", () => {
		expect(getEmbedLayout(null, 352)).toEqual({
			width: 100,
			align: "left",
			aspect: "auto",
			aspectRatio: null,
			height: 352,
		});
	});

	it("reads width, align and an aspect ratio", () => {
		expect(getEmbedLayout({ width: 50, align: "center", aspect: "16:9" }, 352)).toEqual({
			width: 50,
			align: "center",
			aspect: "16:9",
			aspectRatio: "16 / 9",
			height: null,
		});
	});

	it("uses the custom height only with the custom size", () => {
		expect(getEmbedLayout({ aspect: "custom", height: 600 }, 352).height).toBe(600);
		expect(getEmbedLayout({ aspect: "auto", height: 600 }, 352).height).toBe(352);
	});

	it("ignores align at full width", () => {
		expect(getEmbedLayout({ width: 100, align: "center" }, 360).align).toBe("left");
	});

	it("falls back to defaults for unknown values", () => {
		expect(
			getEmbedLayout({ width: 33, align: "right", aspect: "21:9", height: 5000 }, 360),
		).toEqual({ width: 100, align: "left", aspect: "auto", aspectRatio: null, height: 360 });
		expect(getEmbedLayout({ aspect: "custom", height: 50 }, 360)).toMatchObject({
			aspect: "auto",
			height: 360,
		});
	});
});

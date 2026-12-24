import { describe, expect, it } from "vitest";

import { loadEmojiData } from "@/shared/lib/emoji-data";

const everything = () => true;

describe("emoji data", () => {
	it.each(["vi", "en"])("offers the full set in %s without leftover skin components", async (locale) => {
		const data = await loadEmojiData(locale, everything);
		expect(data.emojis.length).toBeGreaterThan(1500);
		expect(data.categories).toHaveLength(9);
		const shown = new Set(data.categories.map((category) => category.index));
		expect(data.emojis.every((emoji) => shown.has(emoji.category))).toBe(true);
		expect(new Set(data.emojis.map((emoji) => emoji.emoji)).size).toBe(data.emojis.length);
	});

	it("lets Vietnamese words match with and without accents", async () => {
		const { emojis } = await loadEmojiData("vi", everything);
		const rocket = emojis.find((emoji) => emoji.emoji === "🚀");
		expect(rocket?.label).toBe("Tên lửa");
		expect(rocket?.tags).toEqual(expect.arrayContaining(["không gian", "khong gian", "ten lua"]));
		const flag = emojis.find((emoji) => emoji.emoji === "🇻🇳");
		expect(flag?.tags).toContain("co: Viet Nam");
	});

	it("falls back to English for any other language", async () => {
		const { emojis } = await loadEmojiData("fr", everything);
		expect(emojis.find((emoji) => emoji.emoji === "🚀")?.label).toBe("Rocket");
	});

	it("maps every skin tone to its own variation", async () => {
		const { emojis } = await loadEmojiData("en", everything);
		expect(emojis.find((emoji) => emoji.emoji === "👋")?.skins).toEqual({
			light: "👋🏻",
			"medium-light": "👋🏼",
			medium: "👋🏽",
			"medium-dark": "👋🏾",
			dark: "👋🏿",
		});
		expect(emojis.find((emoji) => emoji.emoji === "🚀")?.skins).toBeUndefined();
	});

	it("hides emoji newer than the device can draw", async () => {
		const all = await loadEmojiData("en", everything);
		const newest = Math.max(...all.emojis.map((emoji) => emoji.version));
		const newSample = all.emojis.filter((emoji) => emoji.version === newest).map((emoji) => emoji.emoji);
		const older = await loadEmojiData("en", (emoji) => !newSample.includes(emoji));
		expect(older.emojis.some((emoji) => emoji.version === newest)).toBe(false);
		expect(older.emojis).toHaveLength(all.emojis.length - newSample.length);
	});

	it("hides only country and region flags when the device cannot draw them", async () => {
		const { emojis } = await loadEmojiData("en", (emoji) => emoji !== "🇻🇳");
		const shown = emojis.map((emoji) => emoji.emoji);
		expect(shown).not.toContain("🇫🇷");
		expect(shown).not.toContain("🏴󠁧󠁢󠁥󠁮󠁧󠁿");
		expect(shown).toEqual(expect.arrayContaining(["🏁", "🏳️‍🌈"]));
	});
});

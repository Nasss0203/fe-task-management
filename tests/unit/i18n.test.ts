import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";
import { resolveLocale } from "@/i18n/config";
import { getApiErrorMessage, getTranslatedApiErrorMessage } from "@/shared/lib/api-error-message";

function keys(value: Record<string, unknown>, prefix = ""): string[] {
	return Object.entries(value).flatMap(([key, child]) => {
		const path = prefix ? `${prefix}.${key}` : key;
		return typeof child === "object" && child !== null ? keys(child as Record<string, unknown>, path) : [path];
	}).sort();
}

describe("locale and messages", () => {
	it.each(["fr", undefined, "", null])("defaults invalid locale %s to English", (value) => {
		expect(resolveLocale(value)).toBe("en");
	});
	it.each(["en", "vi"])("accepts %s", (locale) => expect(resolveLocale(locale)).toBe(locale));
	it("has identical recursive message keys", () => expect(keys(en)).toEqual(keys(vi)));
	it("keeps Vietnamese text out of the English messages", () => {
		const allowed = ["creator.listing.priceHint", "aiChat.instruction.missingItems", "aiChat.instruction.missingPage"];
		const vietnamese = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
		const leaked = keys(en).filter((key) => {
			const text = key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], en);
			return typeof text === "string" && vietnamese.test(text) && !allowed.includes(key);
		});
		expect(leaked).toEqual([]);
	});
});

describe("translated API errors", () => {
	const t = createTranslator({ locale: "vi", messages: vi, namespace: "errors" });
	const translate = Object.assign((key: string) => t(key as keyof typeof vi.errors), { has: (key: string) => t.has(key as keyof typeof vi.errors) });
	it("uses the translated code", () => {
		expect(getTranslatedApiErrorMessage({ isAxiosError: true, response: { data: { code: "AUTH_INVALID_CREDENTIALS" } } }, translate, "fallback")).toBe(vi.errors.AUTH_INVALID_CREDENTIALS);
	});
	it("falls back for unknown codes", () => {
		expect(getTranslatedApiErrorMessage({ isAxiosError: true, response: { data: { code: "UNKNOWN" } } }, translate, "fallback")).toBe("fallback");
	});
	it("falls back for non-Axios errors", () => expect(getTranslatedApiErrorMessage(new Error("failure"), translate, "fallback")).toBe("fallback"));
	it("preserves the backend reason for Profile", () => {
		const error = { isAxiosError: true, response: { data: { code: "UNKNOWN", message: "Display name is already taken." } } };
		expect(getTranslatedApiErrorMessage(error, translate, getApiErrorMessage(error, "fallback"))).toBe("Display name is already taken.");
	});
});

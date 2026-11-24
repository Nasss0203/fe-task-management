import { describe, expect, it } from "vitest";

import {
	contactHref,
	filterContactInput,
	isValidContactValue,
} from "@/entities/database/lib/contact-value";
import { PropertyType } from "@/entities/database/model/database.types";

describe("contact value", () => {
	it.each([
		[PropertyType.URL, "example.com/docs", true],
		[PropertyType.URL, "https://docs.example.com/a?b=1", true],
		[PropertyType.URL, "javascript:alert(1)", false],
		[PropertyType.URL, "http://localhost", false],
		[PropertyType.URL, "v1.2", false],
		[PropertyType.EMAIL, "lan@test.dev", true],
		[PropertyType.EMAIL, "abc", false],
		[PropertyType.PHONE, "+84 912 345 678", true],
		[PropertyType.PHONE, "(028) 3822-1234", true],
		[PropertyType.PHONE, "123", false],
		[PropertyType.PHONE, "12ab", false],
		[PropertyType.TEXT, "anything", true],
	])("checks %s %s", (type, value, valid) => {
		expect(isValidContactValue(type, value)).toBe(valid);
	});

	it("builds links only for valid values", () => {
		expect(contactHref(PropertyType.URL, "example.com/docs")).toBe("https://example.com/docs");
		expect(contactHref(PropertyType.EMAIL, "lan@test.dev")).toBe("mailto:lan@test.dev");
		expect(contactHref(PropertyType.PHONE, "+84 912 345 678")).toBe("tel:+84912345678");
		expect(contactHref(PropertyType.EMAIL, "abc")).toBeNull();
		expect(contactHref(PropertyType.URL, "")).toBeNull();
		expect(contactHref(PropertyType.TEXT, "lan@test.dev")).toBeNull();
	});

	it("keeps only phone characters in phone input", () => {
		expect(filterContactInput(PropertyType.PHONE, "Tel: +84 (28) 3823-4567 ext.")).toBe(" +84 (28) 3823-4567 .");
		expect(filterContactInput(PropertyType.PHONE, "âs0912")).toBe("0912");
		expect(filterContactInput(PropertyType.EMAIL, "lan@test.dev")).toBe("lan@test.dev");
	});
});

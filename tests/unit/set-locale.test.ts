import { beforeEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "@/features/locale-switch/model/set-locale";

const { set, cookies } = vi.hoisted(() => ({ set: vi.fn(), cookies: vi.fn() }));
vi.mock("next/headers", () => ({ cookies }));

describe("setLocale", () => {
	beforeEach(() => { vi.clearAllMocks(); cookies.mockResolvedValue({ set }); });
	it.each(["en", "vi"])("persists %s for a year", async (locale) => {
		await setLocale(locale);
		expect(set).toHaveBeenCalledWith("NEXT_LOCALE", locale, { path: "/", maxAge: 31536000, sameSite: "lax" });
	});
	it("ignores unsupported values without touching cookies", async () => {
		await setLocale("fr");
		expect(cookies).not.toHaveBeenCalled();
	});
});

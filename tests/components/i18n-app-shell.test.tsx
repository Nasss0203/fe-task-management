import { renderHook, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsSidebar from "@/features/workspace-settings/ui/SettingsSidebar";
import { useSettingsDialog } from "@/features/workspace-settings/model/use-settings-dialog";
import { useFormatRelativeTime } from "@/shared/lib/format-relative-time";
import en from "../../messages/en.json";
import vi_ from "../../messages/vi.json";
import { renderWithIntl } from "../utils/render-with-intl";

const NOW = new Date("2026-11-28T12:00:00Z");

function formatterFor(locale: "en" | "vi") {
	const wrapper = ({ children }: { children: ReactNode }) => (
		<NextIntlClientProvider locale={locale} messages={locale === "vi" ? vi_ : en} timeZone='Asia/Ho_Chi_Minh'>
			{children}
		</NextIntlClientProvider>
	);
	return renderHook(() => useFormatRelativeTime(), { wrapper }).result.current;
}

const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("useFormatRelativeTime", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
	});
	afterEach(() => vi.useRealTimers());

	it.each([
		["en", 10_000, "just now"],
		["en", 5 * MIN, "5m ago"],
		["en", 3 * HOUR, "3h ago"],
		["en", DAY + HOUR, "yesterday"],
		["en", 4 * DAY, "4d ago"],
		["vi", 10_000, "vừa xong"],
		["vi", 5 * MIN, "5 phút trước"],
		["vi", 3 * HOUR, "3 giờ trước"],
		["vi", DAY + HOUR, "hôm qua"],
		["vi", 4 * DAY, "4 ngày trước"],
	] as const)("formats in %s: %i ms ago -> %s", (locale, ms, expected) => {
		expect(formatterFor(locale)(ago(ms))).toBe(expected);
	});

	it("returns an empty string for missing or invalid dates", () => {
		const format = formatterFor("en");
		expect(format(null)).toBe("");
		expect(format("not-a-date")).toBe("");
	});
});

describe("SettingsSidebar for a guest", () => {
	beforeEach(() => useSettingsDialog.setState({ section: "profile", open: true }));

	it("shows only Profile and Preferences when personalOnly", () => {
		renderWithIntl(<SettingsSidebar personalOnly />, { locale: "vi" });
		const labels = screen.getAllByRole("button").map((button) => button.textContent);
		expect(labels).toEqual(["Hồ sơ", "Tuỳ chọn"]);
	});

	it("shows the workspace sections to members", () => {
		renderWithIntl(<SettingsSidebar />);
		expect(screen.getByRole("button", { name: /Members/ })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Billing/ })).toBeInTheDocument();
	});
});

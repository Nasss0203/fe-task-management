import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SettingsSidebar from "@/features/workspace-settings/ui/SettingsSidebar";
import PreferencesSection from "@/features/workspace-settings/ui/sections/PreferencesSection";
import { useSettingsDialog } from "@/features/workspace-settings/model/use-settings-dialog";
import { renderWithIntl } from "../utils/render-with-intl";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/features/locale-switch/model/set-locale", () => ({ setLocale: vi.fn() }));

describe("Settings language preferences", () => {
	beforeEach(() => useSettingsDialog.setState({ section: "profile", open: true }));
	it("places Preferences immediately after Profile and selects it", async () => {
		const user = userEvent.setup();
		renderWithIntl(<SettingsSidebar />);
		const buttons = screen.getAllByRole("button");
		expect(buttons[0]).toHaveTextContent("Profile");
		expect(buttons[1]).toHaveTextContent("Preferences");
		await user.click(buttons[1]);
		expect(useSettingsDialog.getState().section).toBe("preferences");
		expect(useSettingsDialog.getState().open).toBe(true);
	});
	it.each([ ["en", "Preferences", "Language", "English"], ["vi", "Tuỳ chọn", "Ngôn ngữ", "Tiếng Việt"] ] as const)("renders preferences in %s", (locale, title, label, value) => {
		renderWithIntl(<PreferencesSection />, { locale });
		expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
		expect(screen.getByRole("combobox", { name: label })).toHaveTextContent(value);
	});
});

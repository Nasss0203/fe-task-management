import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LocaleSwitcher } from "@/features/locale-switch";
import { renderWithIntl } from "../utils/render-with-intl";
import messages from "../../messages/vi.json";

const { setLocale, refresh, error } = vi.hoisted(() => ({ setLocale: vi.fn(), refresh: vi.fn(), error: vi.fn() }));
vi.mock("@/features/locale-switch/model/set-locale", () => ({ setLocale }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { error } }));

describe("LocaleSwitcher", () => {
	beforeEach(() => { vi.clearAllMocks(); setLocale.mockResolvedValue(undefined); });
	it.each(["en", "vi"] as const)("keeps native language names in %s", async (locale) => {
		const user = userEvent.setup();
		renderWithIntl(<LocaleSwitcher />, { locale });
		await user.click(screen.getByRole("combobox"));
		expect(screen.getByRole("option", { name: "English" })).toBeInTheDocument();
		expect(screen.getByRole("option", { name: "Tiếng Việt" })).toBeInTheDocument();
	});
	it("calls the action before refreshing", async () => {
		const user = userEvent.setup();
		renderWithIntl(<LocaleSwitcher />);
		await user.click(screen.getByRole("combobox", { name: "Language" }));
		await user.click(screen.getByRole("option", { name: "Tiếng Việt" }));
		await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
		expect(setLocale).toHaveBeenCalledWith("vi");
		expect(setLocale.mock.invocationCallOrder[0]).toBeLessThan(refresh.mock.invocationCallOrder[0]);
	});
	it("does nothing when selecting the current language", async () => {
		const user = userEvent.setup();
		renderWithIntl(<LocaleSwitcher />);
		await user.click(screen.getByRole("combobox"));
		await user.click(screen.getByRole("option", { name: "English" }));
		expect(setLocale).not.toHaveBeenCalled();
		expect(refresh).not.toHaveBeenCalled();
	});
	it("disables while pending and retains the old value on failure", async () => {
		let reject: (error: Error) => void = () => undefined;
		setLocale.mockImplementation(() => new Promise((_, fail) => { reject = fail; }));
		const user = userEvent.setup();
		renderWithIntl(<LocaleSwitcher />, { locale: "vi" });
		await user.click(screen.getByRole("combobox"));
		await user.click(screen.getByRole("option", { name: "English" }));
		expect(screen.getByRole("combobox")).toBeDisabled();
		await act(async () => reject(new Error("offline")));
		expect(screen.getByRole("combobox")).toHaveTextContent("Tiếng Việt");
		expect(error).toHaveBeenCalledWith(messages.common.localeChangeFailed);
		expect(refresh).not.toHaveBeenCalled();
	});
	it("supports keyboard selection in compact mode", async () => {
		const user = userEvent.setup();
		renderWithIntl(<LocaleSwitcher variant='compact' />);
		await user.tab();
		expect(screen.getByRole("combobox")).toHaveFocus();
		expect(screen.getByRole("combobox")).toHaveTextContent("EN");
		await user.keyboard("{Enter}{ArrowDown}{Enter}");
		await waitFor(() => expect(setLocale).toHaveBeenCalledWith("vi"));
	});
});

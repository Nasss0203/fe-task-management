import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../messages/en.json";
import { HeaderLanding } from "@/widgets/landing/header";
import { BrowserMockup } from "@/widgets/landing/ui/browser-mockup";
import { CtaSection } from "@/widgets/landing/ui/cta-section";
import { renderWithIntl } from "../utils/render-with-intl";

vi.mock("@/features/auth", () => ({
	useUser: () => ({ user: undefined, isBootstrapped: true }),
}));
vi.mock("next/navigation", () => ({
	usePathname: () => "/",
	useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/features/locale-switch/model/set-locale", () => ({ setLocale: vi.fn() }));

describe("landing header menu", () => {
	let consoleError: ReturnType<typeof vi.spyOn>;
	let consoleWarn: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
		consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
	});

	afterEach(() => {
		consoleError.mockRestore();
		consoleWarn.mockRestore();
	});

	it.each([
		["en", "Open Menu"],
		["vi", "Mở menu"],
	] as const)("has a name, every link and no console output in %s", async (locale, openMenu) => {
		renderWithIntl(<HeaderLanding />, { locale });
		await userEvent.click(screen.getByRole("button", { name: openMenu }));

		const menu = await screen.findByRole("dialog", { name: "Menu" });
		const hrefs = within(menu).getAllByRole("link").map((link) => link.getAttribute("href"));
		expect(hrefs).toEqual([
			"/features", "/templates", "/ai", "/publish", "/pricing", "/dashboard", "/sign-in",
		]);
		expect(consoleError).not.toHaveBeenCalled();
		expect(consoleWarn).not.toHaveBeenCalled();
	});

	it("switches between the menu button and the navigation at the same breakpoint", () => {
		renderWithIntl(<HeaderLanding />);

		const menuButton = screen.getByRole("button", { name: en.landing.header.openMenu });
		expect(menuButton.parentElement).toHaveClass("flex", "lg:hidden");
		expect(menuButton.parentElement).not.toHaveClass("md:hidden");
		expect(screen.getByRole("navigation")).toHaveClass("hidden", "lg:flex");

		const actions = screen.getByRole("combobox", { name: en.landing.header.language }).parentElement;
		expect(actions).toHaveClass("hidden", "md:flex", "md:max-lg:ml-auto");
	});
});

describe("landing text on small screens", () => {
	it("wraps the module names and descriptions instead of cutting them", () => {
		renderWithIntl(<CtaSection />);

		for (const { title, subtitle, status } of Object.values(en.landing.cta.modules)) {
			expect(screen.getByText(title)).not.toHaveClass("truncate");
			expect(screen.getByText(subtitle)).not.toHaveClass("truncate");
			expect(screen.getByText(status)).toHaveClass("shrink-0");
		}
	});

	it("lets the sample address bar shrink", () => {
		const url = "acme-engineering.taskmanly.app/guides/onboarding";
		renderWithIntl(<BrowserMockup url={url}>content</BrowserMockup>);

		const address = screen.getByText(url);
		expect(address).toHaveClass("truncate");
		expect(address.parentElement).toHaveClass("min-w-0");
		expect(address.previousElementSibling).toHaveClass("shrink-0");
		for (const side of [
			address.parentElement?.previousElementSibling,
			address.parentElement?.nextElementSibling,
		]) {
			expect(side).toHaveClass("sm:w-20");
			expect(side).not.toHaveClass("w-20");
		}
	});
});

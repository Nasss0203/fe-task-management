import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import en from "../../messages/en.json";
import viMessages from "../../messages/vi.json";
import PrivacyPage from "@/app/(landing)/privacy/page";
import TermsPage from "@/app/(landing)/terms/page";
import type { Locale } from "@/i18n/config";
import { Footer } from "@/widgets/landing/footer/ui/footer";
import { LEGAL_CONTACT_EMAIL, LEGAL_SECTION_IDS } from "@/widgets/landing/ui/legal-page";
import { renderWithIntl } from "../utils/render-with-intl";

const messages = { en, vi: viMessages };
const locales: Locale[] = ["en", "vi"];

function messageKeys(value: object, prefix = ""): string[] {
	return Object.entries(value).flatMap(([key, child]) =>
		typeof child === "object" && child !== null ? messageKeys(child, `${prefix}${key}.`) : [`${prefix}${key}`],
	);
}

describe.each(locales)("legal pages in %s", (locale) => {
	const t = messages[locale].landing.legal;

	it.each([
		["privacy", PrivacyPage],
		["terms", TermsPage],
	] as const)("renders every %s section without a missing message", (document, Page) => {
		const { container } = renderWithIntl(<Page />, { locale });

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t[document].title);
		const sections = t[document].sections as Record<string, { title: string }>;
		for (const id of LEGAL_SECTION_IDS[document]) {
			expect(screen.getByRole("heading", { level: 2, name: sections[id].title })).toBeInTheDocument();
		}
		expect(screen.getByText(t.projectNotice)).toBeInTheDocument();
		expect(container.textContent).not.toContain("landing.");
		expect(container.textContent).not.toMatch(/<\/?(link|mail)>|\{email\}/);
	});

	it("links the privacy policy to Google permissions, the Google data policy and the contact email", () => {
		renderWithIntl(<PrivacyPage />, { locale });

		expect(screen.getByRole("link", { name: "https://myaccount.google.com/permissions" })).toHaveAttribute(
			"href",
			"https://myaccount.google.com/permissions",
		);
		expect(
			screen.getByRole("link", { name: "https://developers.google.com/terms/api-services-user-data-policy" }),
		).toHaveAttribute("target", "_blank");
		for (const mail of screen.getAllByRole("link", { name: LEGAL_CONTACT_EMAIL })) {
			expect(mail).toHaveAttribute("href", `mailto:${LEGAL_CONTACT_EMAIL}`);
		}
	});
});

describe("legal messages", () => {
	it("has the same keys in English and Vietnamese", () => {
		expect(messageKeys(viMessages.landing.legal)).toEqual(messageKeys(en.landing.legal));
		expect(Object.keys(viMessages.metadata)).toEqual(expect.arrayContaining(["landingPrivacy", "landingTerms"]));
		expect(Object.keys(en.metadata)).toEqual(expect.arrayContaining(["landingPrivacy", "landingTerms"]));
	});
});

describe("landing footer", () => {
	it("links to the privacy policy and the terms of service", () => {
		renderWithIntl(<Footer />);

		expect(screen.getByRole("link", { name: en.landing.footer.privacy })).toHaveAttribute("href", "/privacy");
		expect(screen.getByRole("link", { name: en.landing.footer.terms })).toHaveAttribute("href", "/terms");
	});
});

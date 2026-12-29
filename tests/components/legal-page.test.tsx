import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import en from "../../messages/en.json";
import vi from "../../messages/vi.json";
import { LEGAL_SECTION_IDS, LegalPage } from "@/widgets/landing/ui/legal-page";
import { renderWithIntl } from "../utils/render-with-intl";

describe.each([
	["vi", vi],
	["en", en],
] as const)("privacy policy in %s", (locale, messages) => {
	const { sections } = messages.landing.legal.privacy;

	it("explains the AI features after Slack", () => {
		renderWithIntl(<LegalPage document='privacy' />, { locale });
		const headings = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
		expect(headings).toEqual(LEGAL_SECTION_IDS.privacy.map((id) => sections[id].title));
		expect(headings[headings.indexOf(sections.slack.title) + 1]).toBe(sections.ai.title);
		expect(screen.getByRole("link", { name: "https://ai.google.dev/gemini-api/terms" })).toBeInTheDocument();
		expect(sections.ai.body).toContain("30");
		expect(sections.sharing.body).toContain("Google Gemini");
	});

	it("dates each document on its own", () => {
		const { unmount } = renderWithIntl(<LegalPage document='privacy' />, { locale });
		expect(screen.getByText(/2026-12-29/)).toBeInTheDocument();
		unmount();
		renderWithIntl(<LegalPage document='terms' />, { locale });
		expect(screen.getByText(/2026-12-06/)).toBeInTheDocument();
	});
});

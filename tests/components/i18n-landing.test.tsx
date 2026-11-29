import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import en from "../../messages/en.json";
import viMessages from "../../messages/vi.json";
import { AiPageContent } from "@/app/(landing)/ai/ui/ai-page-content";
import FeaturesPage from "@/app/(landing)/features/page";
import { PricingPageContent } from "@/app/(landing)/pricing/ui/pricing-page-content";
import PublishPage from "@/app/(landing)/publish/page";
import type { Locale } from "@/i18n/config";
import { HeaderLanding } from "@/widgets/landing/header";
import {
	AI_CAPABILITY_IDS,
	CORE_FEATURES,
	MARKETING_TEMPLATES,
	PRICING_FAQ_IDS,
} from "@/widgets/landing/data/marketing-data";
import { TemplatesFaqSection } from "@/widgets/landing/templates";
import { CtaSection } from "@/widgets/landing/ui/cta-section";
import { FeaturesGrid } from "@/widgets/landing/ui/features-grid";
import { HomeAiShowcase } from "@/widgets/landing/ui/home-ai-showcase";
import { HomeTemplatesShowcase } from "@/widgets/landing/ui/home-templates-showcase";
import { renderWithIntl } from "../utils/render-with-intl";

const getBillingPlans = vi.hoisted(() => vi.fn());

vi.mock("@/entities/billing/api/billing.api", async (importOriginal) => ({
	...(await importOriginal<object>()),
	getBillingPlans,
}));
vi.mock("@/features/auth", () => ({ useUser: () => ({ user: null }) }));
vi.mock("next/navigation", () => ({
	usePathname: () => "/",
	useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/features/locale-switch/model/set-locale", () => ({ setLocale: vi.fn() }));

const messages = { en, vi: viMessages };
const locales: Locale[] = ["en", "vi"];

afterEach(() => {
	vi.clearAllMocks();
});

function renderPricing(locale: Locale) {
	getBillingPlans.mockRejectedValue(new Error("Network down"));
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return renderWithIntl(
		<QueryClientProvider client={client}>
			<PricingPageContent />
		</QueryClientProvider>,
		{ locale },
	);
}

describe("landing header", () => {
	it.each([
		["en", "Features", "Pricing", "Language"],
		["vi", "Tính năng", "Bảng giá", "Ngôn ngữ"],
	] as const)("shows the navigation and the language switcher in %s", (locale, features, pricing, language) => {
		renderWithIntl(<HeaderLanding />, { locale });

		expect(screen.getByRole("link", { name: features })).toHaveAttribute("href", "/features");
		expect(screen.getByRole("link", { name: pricing })).toHaveAttribute("href", "/pricing");
		expect(screen.getByRole("combobox", { name: language })).toHaveTextContent(locale.toUpperCase());
	});

	it("offers the language switcher in the mobile menu", async () => {
		const user = userEvent.setup();
		renderWithIntl(<HeaderLanding />, { locale: "vi" });

		await user.click(screen.getByRole("button", { name: "Mở menu" }));

		const menu = await screen.findByRole("dialog");
		expect(within(menu).getByRole("combobox", { name: "Ngôn ngữ" })).toBeInTheDocument();
		expect(within(menu).getByText("Giao diện")).toBeInTheDocument();
	});
});

describe.each(locales)("landing content in %s", (locale) => {
	const t = messages[locale].landing;

	it("renders every home section without a missing message", () => {
		const { container } = renderWithIntl(
			<>
				<FeaturesGrid />
				<HomeTemplatesShowcase />
				<HomeAiShowcase />
				<CtaSection />
			</>,
			{ locale },
		);

		for (const feature of CORE_FEATURES) {
			const item = t.featuresGrid.items[feature.id as keyof typeof t.featuresGrid.items];
			expect(screen.getByRole("heading", { name: item.title })).toBeInTheDocument();
			expect(screen.getByText(item.description)).toBeInTheDocument();
		}
		for (const template of MARKETING_TEMPLATES.filter((entry) => entry.featured)) {
			const item = t.homeTemplates.items[template.id as keyof typeof t.homeTemplates.items];
			expect(screen.getByRole("heading", { name: item.name })).toBeInTheDocument();
		}
		expect(screen.getByDisplayValue(t.homeAi.composer)).toBeInTheDocument();
		expect(container.textContent).not.toContain("landing.");
	});

	it("shows the prompt, result and four items of every AI sample", async () => {
		const user = userEvent.setup();
		const { container } = renderWithIntl(<AiPageContent />, { locale });

		for (const id of AI_CAPABILITY_IDS) {
			const sample = t.ai.capabilities[id as keyof typeof t.ai.capabilities];
			await user.click(screen.getByRole("button", { name: sample.title }));

			expect(screen.getByDisplayValue(sample.prompt)).toBeInTheDocument();
			expect(screen.getByText(sample.result)).toBeInTheDocument();
			for (const item of [sample.item1, sample.item2, sample.item3, sample.item4]) {
				expect(screen.getByText(item)).toBeInTheDocument();
			}
		}
		expect(container.textContent).not.toContain("landing.");
	});

	it("shows every FAQ of the contact and pricing pages", () => {
		renderWithIntl(<TemplatesFaqSection />, { locale });
		for (const item of Object.values(t.faq.items)) {
			expect(screen.getByText(item.question)).toBeInTheDocument();
			expect(screen.getByText(item.answer)).toBeInTheDocument();
		}

		renderPricing(locale);
		expect(Object.keys(t.pricing.faq.items).sort()).toEqual([...PRICING_FAQ_IDS].sort());
		for (const item of Object.values(t.pricing.faq.items)) {
			expect(screen.getByText(item.answer)).toBeInTheDocument();
		}
	});

	it("renders the features and publish pages without a missing message", () => {
		const { container } = renderWithIntl(
			<>
				<FeaturesPage />
				<PublishPage />
			</>,
			{ locale },
		);

		expect(screen.getByRole("heading", { name: t.features.database.title })).toBeInTheDocument();
		expect(
			screen.getByRole("columnheader", { name: t.features.database.mock.owner }),
		).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: t.publish.steps.title })).toBeInTheDocument();
		expect(container.textContent).not.toContain("landing.");
	});
});

describe("landing pricing in Vietnamese", () => {
	it("formats prices, periods and limits for the locale", async () => {
		const user = userEvent.setup();
		renderPricing("vi");

		expect(screen.getByText("mãi mãi")).toBeInTheDocument();
		expect(screen.getAllByText("/ tháng")).toHaveLength(2);
		expect(screen.getByText("Tối đa 25 thành viên")).toBeInTheDocument();
		expect(screen.getByText("10 teamspace")).toBeInTheDocument();
		expect(screen.getByText("2 GB lưu trữ tệp")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Bắt đầu với gói Plus" })).toHaveAttribute("href", "/sign-up");

		await user.click(screen.getByRole("button", { name: "Theo năm" }));
		expect(screen.getAllByText("/ năm")).toHaveLength(2);
	});
});

describe("landing pricing number format", () => {
	it.each([
		["en", ","],
		["vi", "."],
	] as const)("separates thousands the %s way", (locale, separator) => {
		const { container } = renderPricing(locale);
		expect(container.textContent).toMatch(new RegExp(`\\d\\${separator}000`));
	});
});

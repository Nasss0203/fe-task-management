import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TemplateAnalyticsStats, useCategoryName } from "@/entities/template";
import TemplateCard from "@/widgets/landing/templates/ui/template-card";
import { FieldMessage } from "@/widgets/creator-templates/ui/listing/listing-primitives";

import { publicTemplate } from "../fixtures/public-template";
import { renderWithIntl } from "../utils/render-with-intl";

const paidTemplate = {
	...publicTemplate,
	offer_type: "PAID" as const,
	price_amount: 99000,
	categories: [{ id: "cat-1", name: "Productivity", slug: "productivity" }],
};

const totals = {
	views: 1200,
	uniqueViewers: 0,
	guestViews: 0,
	uses: 3,
	paidPurchases: 1,
	grossRevenue: 100000,
	earnings: 95000,
};

function CategoryName({ name }: { name: string }) {
	return <span>{useCategoryName()(name)}</span>;
}

describe("marketplace and Creator Studio translations", () => {
	it.each([
		["en", "₫99,000", "Productivity"],
		["vi", "99.000 ₫", "Năng suất"],
	] as const)("shows the template card in %s", (locale, price, category) => {
		renderWithIntl(
			<QueryClientProvider client={new QueryClient()}>
				<TemplateCard item={paidTemplate} href='/templates/1' />
			</QueryClientProvider>,
			{ locale },
		);

		expect(screen.getByText(price)).toBeInTheDocument();
		expect(screen.getByText(category)).toBeInTheDocument();
	});

	it("keeps renamed, new and prototype-named categories as the API sends them", () => {
		renderWithIntl(
			<>
				<CategoryName name='Deep work' />
				<CategoryName name='toString' />
			</>,
			{ locale: "vi" },
		);

		expect(screen.getByText("Deep work")).toBeInTheDocument();
		expect(screen.getByText("toString")).toBeInTheDocument();
	});

	it.each([
		["en", "Earnings", "₫100,000 gross · after platform fee"],
		["vi", "Thu nhập", "Tổng thu 100.000 ₫ · đã trừ phí nền tảng"],
	] as const)("shows creator analytics in %s", (locale, label, caption) => {
		renderWithIntl(
			<TemplateAnalyticsStats
				totals={totals}
				viewsCaption=''
				isLoading={false}
				isStale={false}
			/>,
			{ locale },
		);

		expect(screen.getByText(label)).toBeInTheDocument();
		expect(screen.getByText(caption)).toBeInTheDocument();
	});

	it("translates listing form validation errors", () => {
		renderWithIntl(<FieldMessage message='priceRequired' />, { locale: "vi" });

		expect(screen.getByRole("alert")).toHaveTextContent("Nhập giá lớn hơn 0.");
	});
});

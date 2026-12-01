import type { Page } from "@playwright/test";
import { API_URL, APP_URL } from "../support/environment";
import { expect, test } from "../support/fixtures";

type PlansResponse = {
	data: {
		items: {
			code: string;
			prices: { billingInterval: string; amount: number }[];
		}[];
	};
};

const PLANS_URL = `${API_URL}/billing/plans`;

const languages = [
	{
		locale: "en",
		monthly: "Monthly Billing",
		yearly: "Yearly Billing",
		plans: [
			["Plus", "₫99,000", "₫990,000", "Save ₫198,000 per year"],
			["Business", "₫249,000", "₫2,490,000", "Save ₫498,000 per year"],
		],
	},
	{
		locale: "vi",
		monthly: "Theo tháng",
		yearly: "Theo năm",
		plans: [
			["Plus", "99.000 ₫", "990.000 ₫", "Tiết kiệm 198.000 ₫ mỗi năm"],
			["Business", "249.000 ₫", "2.490.000 ₫", "Tiết kiệm 498.000 ₫ mỗi năm"],
		],
	},
];

function planCard(page: Page, name: string) {
	return page
		.getByRole("heading", { name, level: 2, exact: true })
		.locator("xpath=ancestor::div[3]");
}

async function openPricing(page: Page) {
	const plansResponse = page.waitForResponse(PLANS_URL);
	await page.goto("/pricing");
	return (await (await plansResponse).json()) as PlansResponse;
}

for (const { locale, monthly, yearly, plans } of languages) {
	test(`shows monthly prices, yearly prices and savings in ${locale}`, async ({
		page,
	}) => {
		await page
			.context()
			.addCookies([{ name: "NEXT_LOCALE", value: locale, url: APP_URL }]);
		const { data } = await openPricing(page);
		const amounts = data.items.map((plan) => [
			plan.code,
			...["MONTHLY", "YEARLY"].map(
				(interval) =>
					plan.prices.find((price) => price.billingInterval === interval)
						?.amount,
			),
		]);
		expect(amounts).toEqual([
			["FREE", undefined, undefined],
			["PLUS", 99000, 990000],
			["BUSINESS", 249000, 2490000],
		]);

		await page.getByRole("button", { name: monthly, exact: true }).click();
		for (const [name, monthlyPrice, , savings] of plans) {
			const card = planCard(page, name);
			await expect(card.getByText(monthlyPrice, { exact: true })).toBeVisible();
			await expect(card.getByText(savings)).toHaveCount(0);
		}

		await page.getByRole("button", { name: yearly, exact: true }).click();
		for (const [name, , yearlyPrice, savings] of plans) {
			const card = planCard(page, name);
			await expect(card.getByText(yearlyPrice, { exact: true })).toBeVisible();
			await expect(card.getByText(savings, { exact: true })).toBeVisible();
		}
	});
}

test("uses the API price and hides savings when the yearly plan has no discount", async ({
	page,
}) => {
	await page.route(PLANS_URL, async (route) => {
		const response = await route.fetch();
		const body = (await response.json()) as PlansResponse;
		const plus = body.data.items.find((plan) => plan.code === "PLUS");
		for (const price of plus?.prices ?? []) {
			price.amount = price.billingInterval === "YEARLY" ? 1_200_000 : 100_000;
		}
		await route.fulfill({ response, json: body });
	});
	await openPricing(page);

	const plus = planCard(page, "Plus");
	await expect(plus.getByText("₫100,000", { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Yearly Billing" }).click();
	await expect(plus.getByText("₫1,200,000", { exact: true })).toBeVisible();
	await expect(plus.getByText(/^Save /)).toHaveCount(0);
});

import { createPage, expect, readData, test } from "../support/fixtures";

const ER_DIAGRAM = `erDiagram
	USERS ||--o{ PAGES : creates
	USERS {
		uuid id PK
		string email
		string name
	}
	PAGES {
		uuid id PK
		uuid user_id FK
		string title
	}`;

for (const theme of ["light", "dark"] as const) {
	test(`keeps every row of an ER diagram readable in ${theme} mode`, async ({ owner }) => {
		const pageId = await createPage(owner, `ER ${theme}`);
		await readData(
			await owner.api.post("pageBlock", {
				data: { page_id: pageId, type: "MERMAID", content: { text: ER_DIAGRAM } },
			}),
		);
		const page = await owner.context.newPage();
		await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
		await page.goto(`/page/${pageId}`);
		const diagram = page.getByRole("img", { name: "Mermaid diagram" });
		await expect(diagram.getByText("email", { exact: true })).toBeVisible();

		const contrasts = await diagram.evaluate((element) => {
			const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
			const luminance = (color: string) => {
				context.fillStyle = color;
				context.fillRect(0, 0, 1, 1);
				const [red, green, blue] = [...context.getImageData(0, 0, 1, 1).data].map((channel) => {
					const value = channel / 255;
					return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
				});
				return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
			};
			const text = [...element.querySelectorAll(".attribute-name span")].map((label) => luminance(getComputedStyle(label).color));
			return [".row-rect-odd", ".row-rect-even"].map((row) => {
				const fills = [...element.querySelectorAll(`${row} path`)].map((path) => getComputedStyle(path).fill).filter((fill) => fill !== "none");
				return Math.min(
					...fills.map(luminance).flatMap((fill) => text.map((ink) => (Math.max(fill, ink) + 0.05) / (Math.min(fill, ink) + 0.05))),
				);
			});
		});
		expect(contrasts.every((value) => Number.isFinite(value) && value >= 4.5), JSON.stringify(contrasts)).toBe(true);
		await page.evaluate(() => localStorage.removeItem("theme"));
		await page.close();
	});
}

import { createPage, expect, readData, test } from "../support/fixtures";

test("sends the owner to Google sign-in with calendar scope and state from a dated database", async ({
	owner,
}) => {
	const page = await owner.context.newPage();
	await page.route("https://accounts.google.com/**", (route) =>
		route.fulfill({ status: 200, contentType: "text/html", body: "" }),
	);

	const pageId = await createPage(owner, `Calendar demo ${Date.now()}`);
	const database = await readData<{ id: string }>(
		await owner.api.post(`pages/${pageId}/databases`, {
			data: { name: "Calendar demo table" },
		}),
	);
	await readData(
		await owner.api.post(`databases/${database.id}/properties`, {
			data: { name: "Demo date", type: "DATE" },
		}),
	);
	const view = await readData<{ id: string }>(
		await owner.api.post(`databases/${database.id}/views`, {
			data: { name: "Calendar", type: "CALENDAR" },
		}),
	);
	const block = await readData<{ id: string }>(
		await owner.api.post("pageBlock", {
			data: {
				page_id: pageId,
				type: "DATABASE_VIEW",
				content: {},
				style_config: {},
				data_config: {},
			},
		}),
	);
	await readData(
		await owner.api.post(`pageBlock/${block.id}/database-views`, {
			data: { database_id: database.id, view_id: view.id },
		}),
	);

	await page.goto(`/page/${pageId}`);
	await page.getByRole("button", { name: "Subscribe in a calendar app" }).click();
	const googleRequest = page.waitForRequest((request) =>
		request.url().startsWith("https://accounts.google.com/"),
	);
	await page
		.getByRole("button", { name: "Connect Google Calendar", exact: true })
		.click();
	const url = new URL((await googleRequest).url());

	expect(url.origin).toBe("https://accounts.google.com");
	expect(url.searchParams.get("scope")).toContain(
		"https://www.googleapis.com/auth/calendar",
	);
	expect(url.searchParams.get("state")).toBeTruthy();
	await page.close();
});

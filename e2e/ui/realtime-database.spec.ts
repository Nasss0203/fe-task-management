import { createPage, expect, readData, test } from "../support/fixtures";

const JOIN_FRAME = '42/realtime,["join",';
const JOIN_SETTLE_MS = 2_000;
const PUSH_DEADLINE_MS = 10_000;

test("refreshes rows and column headers after API changes to an open database", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Realtime database");
	const { id: databaseId } = await readData<{ id: string }>(
		await owner.api.post(`pages/${pageId}/databases`, { data: { name: "Realtime table" } }),
	);
	const databasePath = `databases/${databaseId}`;
	const { id: propertyId } = await readData<{ id: string }>(
		await owner.api.post(`${databasePath}/properties`, { data: { name: "Original column", type: "TEXT" } }),
	);
	const { id: viewId } = await readData<{ id: string }>(
		await owner.api.post(`${databasePath}/views`, { data: { name: "Table", type: "TABLE" } }),
	);
	const { id: blockId } = await readData<{ id: string }>(
		await owner.api.post("pageBlock", {
			data: { page_id: pageId, type: "DATABASE_VIEW", content: {}, style_config: {}, data_config: {} },
		}),
	);
	await readData(await owner.api.post(`pageBlock/${blockId}/database-views`, {
		data: { database_id: databaseId, view_id: viewId },
	}));

	const page = await owner.context.newPage();
	const joined = new Promise<void>((resolve) => {
		page.on("websocket", (socket) => {
			socket.on("framesent", ({ payload }) => {
				const frame = String(payload);
				if (frame.startsWith(JOIN_FRAME) && frame.includes(`page:${pageId}`)) {
					resolve();
				}
			});
		});
	});

	await page.goto(`/page/${pageId}`);
	const table = page.getByRole("table");
	const names = table.getByRole("textbox", { name: "Name", exact: true });
	await expect(table.getByText("Original column", { exact: true })).toBeVisible();
	await expect(names).toHaveCount(0);
	await joined;
	await page.waitForTimeout(JOIN_SETTLE_MS);

	await readData(await owner.api.post(`${databasePath}/rows`, { data: { parentRowId: null } }));
	await expect(names).toHaveCount(1, { timeout: PUSH_DEADLINE_MS });

	await readData(await owner.api.patch(`${databasePath}/properties/${propertyId}`, {
		data: { name: "Renamed column" },
	}));
	await expect(table.getByText("Renamed column", { exact: true })).toBeVisible({ timeout: PUSH_DEADLINE_MS });
	await page.close();
});

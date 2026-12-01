import { API_URL } from "../support/environment";
import { createPage, expect, readData, test } from "../support/fixtures";

test("refuses page requests without access and leaves the page unchanged", async ({
	owner,
	outsider,
	request,
}) => {
	const title = `Private page ${Date.now()}`;
	const pageId = await createPage(owner, title);
	const path = `page/${pageId}`;
	const readTitle = async () =>
		(await readData<{ title: string }>(await owner.api.get(path))).title;
	const edit = { data: { title: "Changed without access" } };

	expect((await request.get(`${API_URL}/${path}`)).status()).toBe(401);
	expect((await request.patch(`${API_URL}/${path}`, edit)).status()).toBe(401);
	expect(await readTitle()).toBe(title);

	expect((await outsider.api.get(path)).status()).toBe(403);
	for (let attempt = 0; attempt < 2; attempt += 1) {
		expect((await outsider.api.patch(path, edit)).status()).toBe(403);
	}
	expect(await readTitle()).toBe(title);

	const ownerEdit = await owner.api.patch(path, {
		data: { title: `${title} edited` },
	});
	expect(ownerEdit.ok()).toBe(true);
	expect(await readTitle()).toBe(`${title} edited`);
});

test("shows a checkout quote only to the workspace owner", async ({
	owner,
	outsider,
	request,
}) => {
	const plans = await readData<{
		items: {
			code: string;
			prices: { id: string; billingInterval: string }[];
		}[];
	}>(await request.get(`${API_URL}/billing/plans`));
	const price = plans.items
		.find((plan) => plan.code === "PLUS")
		?.prices.find((item) => item.billingInterval === "MONTHLY");
	const path = `billing/workspaces/${owner.workspaceId}/checkout-quote?planPriceId=${price?.id}`;

	expect((await owner.api.get(path)).status()).toBe(200);
	expect((await request.get(`${API_URL}/${path}`)).status()).toBe(401);
	expect((await outsider.api.get(path)).status()).toBe(403);
});

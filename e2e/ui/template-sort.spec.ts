import {
	type Account,
	createPage,
	expect,
	readData,
	test,
} from "../support/fixtures";

async function publishTemplate(owner: Account, name: string) {
	const pageId = await createPage(owner, name);
	const { template, version } = await readData<{
		template: { id: string };
		version: { id: string };
	}>(await owner.api.post(`templates/from-page/${pageId}`, { data: { name } }));
	await readData(
		await owner.api.post(`templates/${template.id}/versions/${version.id}/publish`),
	);
	await readData(
		await owner.api.post(`templates/${template.id}/marketplace/publish`, {
			data: { version_id: version.id, offer_type: "FREE" },
		}),
	);
	return template.id;
}

test("lists only rated or liked templates in those two sorts", async ({
	owner,
	viewer,
}) => {
	const prefix = `Sort ${Date.now()}`;
	const ratedId = await publishTemplate(owner, `${prefix} rated`);
	const likedId = await publishTemplate(owner, `${prefix} liked`);
	await publishTemplate(owner, `${prefix} plain`);
	await readData(await viewer.api.post(`templates/${ratedId}/claim`));
	await readData(
		await viewer.api.put(`templates/${ratedId}/review`, { data: { rating: 4 } }),
	);
	await readData(await viewer.api.put(`templates/${likedId}/like`));

	const page = await viewer.context.newPage();
	await page.goto("/dashboard/templates");
	const card = (name: string) =>
		page.getByRole("link", { name: new RegExp(`${prefix} ${name}`) });
	const search = page.getByRole("searchbox", { name: "Search templates" });
	await search.fill(prefix);
	for (const name of ["rated", "liked", "plain"]) {
		await expect(card(name)).toBeVisible();
	}

	await page.getByRole("button", { name: "Top rated" }).click();
	await expect(card("plain")).toHaveCount(0);
	await expect(card("liked")).toHaveCount(0);
	await expect(card("rated")).toBeVisible();

	await page.getByRole("button", { name: "Most liked" }).click();
	await expect(card("rated")).toHaveCount(0);
	await expect(card("plain")).toHaveCount(0);
	await expect(card("liked")).toBeVisible();

	await page.getByRole("button", { name: "Newest" }).click();
	for (const name of ["rated", "liked", "plain"]) {
		await expect(card(name)).toBeVisible();
	}
	await page.close();
});

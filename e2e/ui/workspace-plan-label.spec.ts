import { createPage, expect, readData, test } from "../support/fixtures";
import { runBackendScript } from "../support/environment";

type ListedWorkspace = { id: string; membershipType: string; plan?: { code: string } };

test("labels paid workspaces for members and keeps the plan from guests", async ({ owner, outsider }) => {
	const paidName = `Paid workspace with a very long name that cannot fit ${Date.now()}`;
	await readData(await owner.api.patch(`workspaces/${owner.workspaceId}`, { data: { name: paidName } }));
	const freeName = `Free workspace ${Date.now()}`;
	await readData(await owner.api.post("workspaces", { data: { name: freeName } }));
	const setup = runBackendScript(["enable-public-sites", owner.email, owner.workspaceId]);
	expect(setup.status, setup.stderr).toBe(0);
	const pageId = await createPage(owner, "Shared page");
	await readData(await owner.api.post(`page-shares/page/${pageId}`, {
		data: { user_id: outsider.id, access_level: "VIEWER" },
	}));

	const shared = (await readData<ListedWorkspace[]>(await outsider.api.get("workspaces")))
		.find(({ id }) => id === owner.workspaceId);
	expect(shared?.membershipType).toBe("GUEST");
	expect(shared).not.toHaveProperty("plan");

	const openMenu = async (account: typeof owner) => {
		const page = await account.context.newPage();
		page.setDefaultTimeout(15_000);
		await page.goto("/dashboard");
		await page.locator("[data-tour='workspace-menu']").click();
		return page;
	};
	const page = await openMenu(owner);
	const paidRow = page.getByRole("menuitem", { name: paidName });
	const label = paidRow.getByText("Plus", { exact: true });
	await expect(label).toBeVisible();
	const freeRow = page.getByRole("menuitem", { name: freeName });
	await expect(freeRow).toBeVisible();
	await expect(freeRow.locator("[data-slot='badge']")).toHaveCount(0);
	expect(await label.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
	const [rowBox, labelBox] = [await paidRow.boundingBox(), await label.boundingBox()];
	expect(labelBox!.x + labelBox!.width).toBeLessThanOrEqual(rowBox!.x + rowBox!.width);

	const guestPage = await openMenu(outsider);
	const guestRow = guestPage.getByRole("menuitem", { name: paidName });
	await expect(guestRow.getByText("Guest", { exact: true })).toBeVisible();
	await expect(guestRow.getByText("Plus", { exact: true })).toHaveCount(0);

	const shots = process.env.PLAN_LABEL_SHOTS;
	if (shots) {
		for (const colorScheme of ["light", "dark"] as const) {
			await page.evaluate((theme) => document.documentElement.classList.toggle("dark", theme === "dark"), colorScheme);
			await page.waitForTimeout(300);
			await page.getByRole("menu").screenshot({ path: `${shots}/menu-${colorScheme}.png` });
		}
		await guestPage.getByRole("menu").screenshot({ path: `${shots}/menu-guest.png` });
	}
	await page.close();
	await guestPage.close();
});

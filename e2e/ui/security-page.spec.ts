import { expect, registerAccount, test } from "../support/fixtures";

test("returns to the security page after sign-in and changes the password there", async ({
	page,
}) => {
	const account = await registerAccount("security");
	const nextPassword = `${account.password}-next`;
	const signIn = async (password: string) => {
		await page.getByLabel("Email or username").fill(account.email);
		await page.getByLabel("Password", { exact: true }).fill(password);
		await page.getByRole("button", { name: "Sign in", exact: true }).click();
	};
	const field = (name: string) => page.getByPlaceholder(name, { exact: true });
	const save = async (current: string) => {
		await field("Current password").fill(current);
		await field("New password (min. 6 characters)").fill(nextPassword);
		await field("Confirm new password").fill(nextPassword);
		await page.getByRole("button", { name: "Save password" }).click();
	};

	await page.goto("/settings/security");
	await expect(page).toHaveURL(/\/sign-in\?next=%2Fsettings%2Fsecurity$/);
	await signIn(account.password);
	await expect(page).toHaveURL(/\/settings\/security$/);
	await expect(page.getByRole("heading", { name: "Security" })).toBeVisible();

	await save(`${account.password}-wrong`);
	await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
	await expect(field("Current password")).not.toHaveValue("");

	await save(account.password);
	await expect(page.getByText("Password changed")).toBeVisible();
	await expect(field("Current password")).toHaveValue("");
	await page.reload();
	await expect(field("Current password")).toBeVisible();

	await page.context().clearCookies();
	await page.goto("/sign-in");
	await signIn(account.password);
	await expect(page.getByText("Sign-in failed")).toBeVisible();
	await signIn(nextPassword);
	await expect(page).toHaveURL(/\/dashboard$/);
});

test("opens the security page from the profile settings", async ({ owner }) => {
	const page = await owner.context.newPage();
	await page.goto("/dashboard");
	await page.locator("[data-tour='workspace-menu']").click();
	await page.getByRole("menuitem", { name: "Settings" }).click();
	await page
		.getByRole("dialog")
		.getByRole("link", { name: "Change password" })
		.click();

	await expect(page).toHaveURL(/\/settings\/security$/);
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(
		page.getByPlaceholder("Current password", { exact: true }),
	).toBeVisible();
	await page.close();
});

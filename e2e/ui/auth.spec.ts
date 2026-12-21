import { expect, registerAccount, test } from "../support/fixtures";

test("rejects a wrong password, then signs in and keeps the session after a reload", async ({
	page,
}) => {
	const account = await registerAccount("login");
	const password = page.getByLabel("Password", { exact: true });
	const signIn = page.getByRole("button", { name: "Sign in", exact: true });

	await page.goto("/sign-in");
	await page.getByLabel("Email or username").fill(account.email);
	await password.fill(`${account.password}-wrong`);
	await signIn.click();

	await expect(page.getByText("Sign-in failed")).toBeVisible();
	await expect(page).toHaveURL(/\/sign-in$/);
	expect(await page.context().cookies()).toEqual([]);

	await password.fill(account.password);
	await signIn.click();

	const greeting = page.getByText(account.username);
	await expect(page).toHaveURL(/\/dashboard$/);
	await expect(greeting).toBeVisible();

	await page.reload();

	await expect(page).toHaveURL(/\/dashboard$/);
	await expect(greeting).toBeVisible();
});

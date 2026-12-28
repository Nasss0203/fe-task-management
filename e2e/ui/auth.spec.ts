import { API_URL, APP_URL } from "../support/environment";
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

test("keeps the session when the answer to a token refresh is lost", async ({
	owner,
}) => {
	const refreshUrl = `${API_URL}/auth/refresh`;
	const tokenInBrowser = async () =>
		(await owner.context.cookies(refreshUrl))[0].value;
	const token = await tokenInBrowser();
	const answers: number[] = [];
	const interrupted = await owner.context.newPage();
	await interrupted.route(refreshUrl, async (route) => {
		const { status } = await fetch(refreshUrl, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Cookie: `refresh_token=${token}`,
				Origin: APP_URL,
			},
			body: "{}",
		});
		answers.push(status);
		await route.abort();
	});

	await interrupted.goto("/dashboard", { waitUntil: "commit" });
	await expect.poll(() => answers[0]).toBe(201);
	await interrupted.unrouteAll({ behavior: "ignoreErrors" });
	await interrupted.close();
	expect(await tokenInBrowser()).toBe(token);

	const reopened = await owner.context.newPage();
	await reopened.goto("/dashboard");
	await expect(
		reopened.locator("[data-tour='workspace-menu']"),
	).toBeVisible();
	await reopened.close();
});

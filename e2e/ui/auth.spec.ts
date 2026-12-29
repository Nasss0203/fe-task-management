import { API_URL, APP_URL } from "../support/environment";
import {
	createPage,
	expect,
	registerAccount,
	test,
} from "../support/fixtures";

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
		await route.abort().catch(() => undefined);
	});

	await interrupted.goto("/dashboard", { waitUntil: "commit" });
	await expect.poll(() => answers[0]).toBe(201);
	await interrupted.close();
	expect(await tokenInBrowser()).toBe(token);

	const reopened = await owner.context.newPage();
	await reopened.goto("/dashboard");
	await expect(
		reopened.locator("[data-tour='workspace-menu']"),
	).toBeVisible();
	await reopened.close();
});

test("offers to try again when the server cannot be reached", async ({
	owner,
}) => {
	const page = await owner.context.newPage();
	await page.route(`${API_URL}/auth/refresh`, (route) => route.abort());

	await page.goto("/dashboard");
	await expect(
		page.getByRole("heading", { name: "Can't reach the server" }),
	).toBeVisible();
	await expect(page).toHaveURL(/\/dashboard$/);

	await page.unrouteAll({ behavior: "ignoreErrors" });
	await page.getByRole("button", { name: "Try again" }).click();
	await expect(page.locator("[data-tour='workspace-menu']")).toBeVisible();
	await page.close();
});

test("saves typed text when a token refresh fails once", async ({ owner }) => {
	const pageId = await createPage(owner, `Refresh ${Date.now()}`);
	const text = "Typed while the token expired";
	const page = await owner.context.newPage();
	await page.goto(`/page/${pageId}`);
	await page.getByRole("button", { name: "Press '/' for commands" }).click();
	const editor = page.getByRole("combobox", {
		name: "Type '/' for commands",
	});
	await expect(editor).toBeFocused();

	let failedRefreshes = 0;
	await page.route(
		`${API_URL}/auth/refresh`,
		(route) => {
			failedRefreshes += 1;
			return route.abort();
		},
		{ times: 1 },
	);
	let rejectedSaves = 0;
	await page.route(`${API_URL}/pageBlock/**`, (route) => {
		if (route.request().method() !== "PATCH" || rejectedSaves > 0) {
			return route.continue();
		}
		rejectedSaves += 1;
		return route.fulfill({
			status: 401,
			headers: {
				"access-control-allow-origin": APP_URL,
				"access-control-allow-credentials": "true",
			},
			json: { message: "Unauthorized" },
		});
	});
	const saved = page.waitForResponse(
		(response) =>
			response.request().method() === "PATCH" && response.status() === 200,
	);
	await editor.fill(text);
	await saved;

	expect({ failedRefreshes, rejectedSaves }).toEqual({
		failedRefreshes: 1,
		rejectedSaves: 1,
	});
	await expect(page).toHaveURL(new RegExp(`/page/${pageId}$`));
	await page.reload();
	await expect(page.getByText(text)).toBeVisible();
	await page.close();
});

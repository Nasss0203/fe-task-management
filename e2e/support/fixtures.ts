import { randomBytes } from "node:crypto";
import {
	expect,
	request,
	test as base,
	type APIRequestContext,
	type APIResponse,
	type Browser,
	type BrowserContext,
} from "@playwright/test";
import { API_URL, APP_URL, runBackendScript } from "./environment";

const REFRESH_WINDOW_MS = 60_000;
const MAX_REFRESHES_BEFORE_TEST = 10;
const refreshedAt: number[] = [];

export type Credentials = {
	id: string;
	email: string;
	username: string;
	password: string;
};

export type Account = {
	id: string;
	email: string;
	username: string;
	workspaceId: string;
	context: BrowserContext;
	api: APIRequestContext;
};

type WorkerFixtures = {
	owner: Account;
	viewer: Account;
	outsider: Account;
};

export async function readData<T>(response: APIResponse): Promise<T> {
	expect(response.ok(), `${response.url()} returned ${response.status()}`).toBe(
		true,
	);
	return ((await response.json()) as { data: T }).data;
}

export async function registerAccount(role: string): Promise<Credentials> {
	const username = `${role}-${randomBytes(6).toString("hex")}`;
	const email = `${username}@e2e.example.test`;
	const password = randomBytes(18).toString("base64url");
	const api = await request.newContext();

	try {
		const user = await readData<{ id: string }>(
			await api.post(`${API_URL}/auth/register`, {
				data: { email, username, password },
			}),
		);
		const verified = runBackendScript(["verify-email", email]);
		expect(verified.status, verified.stderr).toBe(0);
		return { id: user.id, email, username, password };
	} finally {
		await api.dispose();
	}
}

export async function createPage(account: Account, title: string) {
	const page = await readData<{ id: string }>(
		await account.api.post("page", {
			data: { workspace_id: account.workspaceId, title },
		}),
	);
	return page.id;
}

async function useAccount(
	browser: Browser,
	role: string,
	provide: (account: Account) => Promise<void>,
) {
	const { id, email, username, password } = await registerAccount(role);
	const context = await browser.newContext({
		baseURL: APP_URL,
		locale: "en-US",
	});
	context.on("request", (request) => {
		if (request.url().endsWith("/auth/refresh")) refreshedAt.push(Date.now());
	});
	const { access_token } = await readData<{ access_token: string }>(
		await context.request.post(`${API_URL}/auth/login`, {
			data: { email, password },
		}),
	);
	const api = await request.newContext({
		baseURL: `${API_URL}/`,
		extraHTTPHeaders: { Authorization: `Bearer ${access_token}` },
	});
	const workspaces = await readData<{ id: string }[]>(
		await api.get("workspaces"),
	);

	await provide({
		id,
		email,
		username,
		workspaceId: workspaces[0].id,
		context,
		api,
	});
	await api.dispose();
	await context.close();
}

async function waitForRefreshLimit() {
	const recent = () =>
		refreshedAt.filter((time) => Date.now() - time < REFRESH_WINDOW_MS).length;
	while (recent() > MAX_REFRESHES_BEFORE_TEST) {
		await new Promise((resolve) => setTimeout(resolve, 1_000));
	}
}

export const test = base.extend<{ refreshLimit: void }, WorkerFixtures>({
	refreshLimit: [
		async ({}, use) => {
			await waitForRefreshLimit();
			await use();
		},
		{ auto: true, timeout: REFRESH_WINDOW_MS + 10_000 },
	],
	owner: [
		async ({ browser }, use) => useAccount(browser, "owner", use),
		{ scope: "worker" },
	],
	viewer: [
		async ({ browser }, use) => useAccount(browser, "viewer", use),
		{ scope: "worker" },
	],
	outsider: [
		async ({ browser }, use) => useAccount(browser, "outsider", use),
		{ scope: "worker" },
	],
});

export { expect };

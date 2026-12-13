import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";
import { API_URL, APP_URL, BACKEND_DIR } from "./e2e/support/environment";

export default defineConfig({
	testDir: "./e2e",
	outputDir: "./test-results",
	fullyParallel: false,
	workers: 1,
	retries: 0,
	forbidOnly: true,
	timeout: 60_000,
	expect: { timeout: 10_000 },
	reporter: "list",
	use: {
		baseURL: APP_URL,
		locale: "en-US",
		trace: "off",
		video: "off",
		screenshot: "off",
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: [
		{
			name: "backend",
			command:
				"node -r ts-node/register/transpile-only scripts/e2e-backend.ts start",
			cwd: BACKEND_DIR,
			url: API_URL,
			timeout: 120_000,
			reuseExistingServer: false,
			stdout: "pipe",
		},
		{
			name: "frontend",
			command: "npx next build && npx next start --port 3100",
			url: APP_URL,
			timeout: 300_000,
			reuseExistingServer: false,
			env: {
				...process.env,
				NODE_ENV: "production",
				NEXT_TELEMETRY_DISABLED: "1",
				NEXT_PUBLIC_API_URL: API_URL,
				NEXT_PUBLIC_REALTIME_URL: new URL(API_URL).origin,
				NEXT_PUBLIC_APP_DOMAIN: "",
				NEXT_PUBLIC_AI_EXTERNAL_PROVIDER: "",
				NEXT_PUBLIC_USER_GUIDE_ENABLED: "true",
				TEMPLATE_RENDER_INTERNAL_KEY: randomBytes(32).toString("base64"),
			} as Record<string, string>,
		},
	],
});

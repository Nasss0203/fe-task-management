import { expect, test } from "@playwright/test";
import { runBackendScript } from "../support/environment";

const target = {
	DB_HOST: "localhost",
	DB_PORT: "5432",
	DB_NAME: "taskmanly_e2e_test",
};

for (const [name, value] of [
	["DB_HOST", "db.example.test"],
	["DB_PORT", "5433"],
	["DB_NAME", "task_manly_v2"],
] as const) {
	test(`refuses to prepare the database when ${name} is wrong`, () => {
		const result = runBackendScript(["prepare"], { ...target, [name]: value });

		expect(result.status).toBe(1);
		expect(result.stderr).toContain(`E2E refused: ${name} must be`);
		expect(result.stdout).toBe("");
	});
}

test("refuses to verify an account that is not a test account", () => {
	const result = runBackendScript(
		["verify-email", "someone@example.com"],
		target,
	);

	expect(result.status).toBe(1);
	expect(result.stderr).toContain("E2E refused: not a test account");
});

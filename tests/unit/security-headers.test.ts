import { describe, expect, it } from "vitest";

import nextConfig from "../../next.config";

async function getGlobalHeaders(): Promise<Map<string, string>> {
	const rules = (await nextConfig.headers?.()) ?? [];
	const globalRule = rules.find((rule) => rule.source === "/:path*");

	return new Map(
		globalRule?.headers.map(({ key, value }) => [key, value]) ?? [],
	);
}

describe("security headers", () => {
	it("hides the framework name", () => {
		expect(nextConfig.poweredByHeader).toBe(false);
	});

	it("adds the security headers to every path", async () => {
		const headers = await getGlobalHeaders();

		expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
		expect(headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
		expect(headers.get("Permissions-Policy")).toBe(
			"camera=(), microphone=(), geolocation=(), payment=(), usb=()",
		);
	});

	it("keeps the content security policy", async () => {
		const policy = (await getGlobalHeaders()).get("Content-Security-Policy");

		expect(policy).toContain("default-src 'self'");
		expect(policy).toContain("object-src 'none'");
		expect(policy).toContain("frame-ancestors 'self'");
	});
});

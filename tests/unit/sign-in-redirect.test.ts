import { describe, expect, it } from "vitest";

import { getSignInHref } from "@/shared/api/api-client";
import { getSafeRedirectPath } from "@/shared/lib/safe-redirect";

describe("getSignInHref", () => {
	it.each([
		["/invite/workspace", "?token=3f0c1a52-7d7e-4b0e-9a57-0d5f8f6a1c11"],
		["/join/teamspace/abc_DEF-123", ""],
		["/settings/security", ""],
		["/share/abc", "?a=1&b=2"],
	])("brings the user back to %s%s after signing in", (pathname, search) => {
		const href = new URL(getSignInHref(pathname, search), "http://app.test");

		expect(href.pathname).toBe("/sign-in");
		expect(getSafeRedirectPath(href.searchParams.get("next"))).toBe(
			`${pathname}${search}`,
		);
	});

	it.each(["/page/p1", "/dashboard", "/", "/sign-up", "/invited"])(
		"goes to a plain sign-in from %s",
		(pathname) => {
			expect(getSignInHref(pathname, "?x=1")).toBe("/sign-in");
		},
	);
});

import { describe, expect, it } from "vitest";

import { buildApiProxyRewrites } from "@/shared/lib/api-proxy-rewrites";

const API = "https://api.staging.example.com";

describe("buildApiProxyRewrites", () => {
	it("proxies /api/v1 to the configured API origin", () => {
		expect(buildApiProxyRewrites(API)).toEqual([
			{
				source: "/api/v1/:path*",
				destination: `${API}/api/v1/:path*`,
			},
		]);
	});

	it("accepts a trailing slash on the API origin", () => {
		expect(buildApiProxyRewrites(`${API}/`)).toEqual([
			{
				source: "/api/v1/:path*",
				destination: `${API}/api/v1/:path*`,
			},
		]);
	});

	it.each([
		["missing", undefined],
		["empty", ""],
		["not a URL", "taskmanly-api"],
		["plain http", "http://api.staging.example.com"],
		["with a path", `${API}/api/v1`],
		["with a query", `${API}/?x=1`],
		["with a fragment", `${API}/#top`],
		["with credentials", "https://user:pass@api.staging.example.com"],
	])("adds no rewrite when the target is %s", (_label, target) => {
		expect(buildApiProxyRewrites(target)).toEqual([]);
	});
});

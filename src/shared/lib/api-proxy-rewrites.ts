export type ApiProxyRewrite = {
	source: string;
	destination: string;
};

export function buildApiProxyRewrites(
	target: string | undefined,
): ApiProxyRewrite[] {
	if (!target) {
		return [];
	}

	let url: URL;
	try {
		url = new URL(target);
	} catch {
		return [];
	}

	if (
		url.protocol !== "https:" ||
		url.username ||
		url.password ||
		url.pathname !== "/" ||
		url.search ||
		url.hash
	) {
		return [];
	}

	return [
		{
			source: "/api/v1/:path*",
			destination: `${url.origin}/api/v1/:path*`,
		},
	];
}

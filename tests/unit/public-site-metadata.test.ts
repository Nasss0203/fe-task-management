import { describe, expect, it } from "vitest";

import {
	buildPublicSiteMetadata,
	resolvePublicSitePath,
} from "@/entities/public-site/lib/public-site-metadata";
import type { PublicSitePage } from "@/entities/public-site/model/public-site.types";

const sitePage = (overrides: Partial<PublicSitePage> = {}): PublicSitePage => ({
	subdomain: "docs",
	path: "/api",
	breadcrumbs: [],
	page: {
		id: "page-1",
		title: "API",
		slug: "api",
		icon: null,
		cover_url: null,
		updated_at: "2026-11-24",
	},
	blocks: [],
	seo: { title: null, description: null, indexing: false },
	capabilities: { updates_enabled: false, authenticated: false, can_update: false },
	...overrides,
});

describe("buildPublicSiteMetadata", () => {
	it("uses the page title and hides a site without SEO settings from search engines", () => {
		const metadata = buildPublicSiteMetadata(sitePage());

		expect(metadata.title).toBe("API");
		expect(metadata.description).toBeNull();
		expect(metadata.robots).toEqual({ index: false, follow: false });
	});

	it("joins the page and site titles, adds the description and allows indexing when turned on", () => {
		const metadata = buildPublicSiteMetadata(
			sitePage({ seo: { title: "Docs", description: "Guides", indexing: true } }),
			"https://docs.example.com/api",
		);

		expect(metadata.title).toBe("API · Docs");
		expect(metadata.description).toBe("Guides");
		expect(metadata.robots).toEqual({ index: true, follow: true });
		expect(metadata.openGraph).toMatchObject({
			title: "API · Docs",
			description: "Guides",
			url: "https://docs.example.com/api",
			siteName: "Docs",
		});
	});

	it("uses only the site title on the root page", () => {
		const metadata = buildPublicSiteMetadata(
			sitePage({ path: "/", seo: { title: "Docs", description: null, indexing: true } }),
		);

		expect(metadata.title).toBe("Docs");
	});

	it("shares the page cover as the preview image only when it is an absolute URL", () => {
		const withCover = buildPublicSiteMetadata(
			sitePage({ page: { ...sitePage().page, cover_url: "https://cdn.example.com/c.png" } }),
		);
		const relativeCover = buildPublicSiteMetadata(
			sitePage({ page: { ...sitePage().page, cover_url: "/covers/c.png" } }),
		);

		expect(withCover.openGraph?.images).toEqual([{ url: "https://cdn.example.com/c.png" }]);
		expect(withCover.twitter).toMatchObject({ card: "summary_large_image" });
		expect(relativeCover.openGraph?.images).toBeUndefined();
		expect(relativeCover.twitter).toMatchObject({ card: "summary" });
	});

	it("uses the site favicon only when it is an absolute URL", () => {
		const theme = { logo_url: null, accent_color: null };
		const withFavicon = buildPublicSiteMetadata(
			sitePage({ theme: { ...theme, favicon_url: "https://cdn.example.com/icon.png" } }),
		);
		const relativeFavicon = buildPublicSiteMetadata(
			sitePage({ theme: { ...theme, favicon_url: "/icon.png" } }),
		);

		expect(withFavicon.icons).toEqual({ icon: "https://cdn.example.com/icon.png" });
		expect(relativeFavicon.icons).toBeUndefined();
		expect(buildPublicSiteMetadata(sitePage()).icons).toBeUndefined();
	});

	it("hides a missing or unavailable page from search engines", () => {
		expect(buildPublicSiteMetadata(null)).toMatchObject({
			title: "Page not found",
			robots: { index: false, follow: false },
		});
	});
});

describe("resolvePublicSitePath", () => {
	it.each([
		[undefined, "/"],
		[[], "/"],
		[["docs", "api"], "/docs/api"],
	])("turns %j into %s", (path, expected) => {
		expect(resolvePublicSitePath(path)).toBe(expected);
	});
});

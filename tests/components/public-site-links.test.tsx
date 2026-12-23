import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { ReadOnlyRichText } from "@/entities/page-block/ui/read-only-block-content";
import { publicSiteApi } from "@/entities/public-site/api/public-site.api";
import type { PublicPageBlock, PublicSitePage } from "@/entities/public-site/model/public-site.types";
import { PublicPage } from "@/widgets/public-page/ui/PublicPage";

const navigation = vi.hoisted(() => ({ pathname: "/public/thesis" }));

vi.mock("next/navigation", async (importOriginal) => ({
	...(await importOriginal<typeof import("next/navigation")>()),
	usePathname: () => navigation.pathname,
}));

const ROOT_ID = "11111111-1111-4111-8111-111111111111";
const CHAPTER_ID = "22222222-2222-4222-8222-222222222222";
const PRIVATE_ID = "33333333-3333-4333-8333-333333333333";
const APP = "https://app.example.com";

function block(id: string, type: PageBlockType, content: Record<string, unknown>) {
	return { id, type, content, style_config: null, order_index: 0, parent_block_id: null, data_config: null, is_open: true } as unknown as PublicPageBlock;
}

const site: PublicSitePage = {
	subdomain: "thesis",
	path: "/",
	breadcrumbs: [],
	page: { id: ROOT_ID, title: "Thesis", slug: null, icon: null, cover_url: null, updated_at: "2026-12-23" },
	blocks: [
		block("internal", PageBlockType.TEXT, { text: `[Internal](${APP}/page/${CHAPTER_ID.toUpperCase()}?from=menu#block-1)` }),
		block("root", PageBlockType.TEXT, { text: `[Home](${APP}/page/${ROOT_ID})` }),
		block("private", PageBlockType.TEXT, { text: `[Private](${APP}/page/${PRIVATE_ID})` }),
		block("external", PageBlockType.TEXT, { text: `[External](https://example.org/docs/page/${CHAPTER_ID})` }),
		block("mention", PageBlockType.TEXT, { text: `See @[page](page:${CHAPTER_ID})` }),
		block("private-mention", PageBlockType.TEXT, { text: `@[page](page:${PRIVATE_ID})` }),
		block("bookmark", PageBlockType.BOOKMARK, { url: `${APP}/page/${CHAPTER_ID}`, title: "Saved chapter" }),
	],
	seo: { title: null, description: null, indexing: false },
	capabilities: { updates_enabled: false, authenticated: false, can_update: false },
};

function renderSite() {
	render(
		<QueryClientProvider client={new QueryClient()}>
			<PublicPage publicSite={site} />
		</QueryClientProvider>,
	);
}

describe("links to pages inside a public site", () => {
	beforeEach(() => {
		navigation.pathname = "/public/thesis";
		vi.spyOn(publicSiteApi, "getPublicSiteNavigation").mockResolvedValue({
			subdomain: "thesis",
			pages: [
				{ page_id: ROOT_ID, title: "Thesis", icon: null, path: "/", navigation_parent_id: null },
				{ page_id: CHAPTER_ID, title: "Chapter one", icon: "📘", path: "/chapter-one", navigation_parent_id: ROOT_ID },
			],
		});
	});

	it.each([
		["/public/thesis", "/public/thesis", "/public/thesis/chapter-one"],
		["/", "/", "/chapter-one"],
	])("opens published pages on the site when the address is %s", async (pathname, home, chapter) => {
		navigation.pathname = pathname;
		renderSite();

		await waitFor(() =>
			expect(screen.getByRole("link", { name: "Internal" })).toHaveAttribute("href", `${chapter}#block-1`),
		);
		expect(screen.getByRole("link", { name: "Internal" })).not.toHaveAttribute("target");
		expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", home);
		expect(screen.getByRole("link", { name: "📘 Chapter one" })).toHaveAttribute("href", chapter);
		expect(screen.getByRole("link", { name: /Saved chapter/ })).toHaveAttribute("href", chapter);
	});

	it("leaves unpublished pages and other websites unchanged", async () => {
		renderSite();
		await screen.findByRole("link", { name: "📘 Chapter one" });

		expect(screen.getByRole("link", { name: "Private" })).toHaveAttribute("href", `${APP}/page/${PRIVATE_ID}`);
		expect(screen.getByRole("link", { name: "External" })).toHaveAttribute("href", `https://example.org/docs/page/${CHAPTER_ID}`);
		expect(screen.getByRole("link", { name: "External" })).toHaveAttribute("target", "_blank");
		expect(screen.getByText("No access")).toBeInTheDocument();
	});

	it("keeps app links as written outside a public site", () => {
		render(<ReadOnlyRichText text={`[Chapter](${APP}/page/${CHAPTER_ID})`} />);

		expect(screen.getByRole("link", { name: "Chapter" })).toHaveAttribute("href", `${APP}/page/${CHAPTER_ID}`);
	});
});

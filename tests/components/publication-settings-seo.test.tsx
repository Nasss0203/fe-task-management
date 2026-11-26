import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PagePublication } from "@/entities/page-publication/model/page-publication.types";
import { PublicationSettingsDialog } from "@/features/page-publish/ui/PublicationSettingsDialog";

const mutateAsync = vi.fn();

vi.mock("@/entities/page-publication/model/page-publication.mutations", () => ({
	useUpdatePublicationSettings: () => ({ mutateAsync, isPending: false }),
}));
vi.mock("@/entities/attachment/model/page.mutations", () => ({
	useUploadAttachment: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const publication = (seo?: PagePublication["seo"]): PagePublication => ({
	id: "pub-1",
	page_id: "page-1",
	site_id: "site-1",
	subdomain: "docs",
	parent_publication_id: null,
	path: "/",
	publication_type: "DIRECT",
	include_descendants: true,
	allow_updates: false,
	seo,
	published: true,
	published_at: "2026-11-24",
	unpublished_at: null,
	visibility_override: null,
});

const renderDialog = (value: PagePublication | null) =>
	render(
		<PublicationSettingsDialog
			open
			onOpenChange={vi.fn()}
			pageId='page-1'
			publication={value}
			draftIncludeDescendants
			onDraftIncludeDescendantsChange={vi.fn()}
		/>,
	);

describe("PublicationSettingsDialog SEO", () => {
	beforeEach(() => {
		mutateAsync.mockReset().mockResolvedValue(undefined);
	});

	it("saves the trimmed title and description of the site", async () => {
		renderDialog(publication({ title: null, description: null, indexing: false }));

		await userEvent.type(screen.getByLabelText("Site title"), "  Docs ");
		await userEvent.type(screen.getByLabelText("Description"), "Guides");
		await userEvent.click(screen.getByRole("button", { name: "Save" }));

		expect(mutateAsync).toHaveBeenCalledWith({
			siteId: "site-1",
			payload: { seo_title: "Docs", seo_description: "Guides" },
		});
		expect(screen.getByText("7/70")).toBeInTheDocument();
	});

	it("keeps Save disabled until the text changes", () => {
		renderDialog(publication({ title: "Docs", description: null, indexing: false }));

		expect(screen.getByLabelText("Site title")).toHaveValue("Docs");
		expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
	});

	it("turns search engine indexing on right away", async () => {
		renderDialog(publication({ title: null, description: null, indexing: false }));

		const toggle = screen.getByRole("switch", { name: "Search engine indexing" });
		expect(toggle).toHaveAttribute("aria-checked", "false");

		await userEvent.click(toggle);

		expect(mutateAsync).toHaveBeenCalledWith({
			siteId: "site-1",
			payload: { search_indexing: true },
		});
	});

	it("disables SEO fields before the page is published", () => {
		renderDialog(null);

		expect(screen.getByLabelText("Site title")).toBeDisabled();
		expect(screen.getByRole("switch", { name: "Search engine indexing" })).toBeDisabled();
	});
});

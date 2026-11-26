import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
	PagePublication,
	PublicationTheme,
} from "@/entities/page-publication/model/page-publication.types";
import { PublicationSettingsDialog } from "@/features/page-publish/ui/PublicationSettingsDialog";
import { toast } from "sonner";

const updateSettings = vi.fn();
const uploadAttachment = vi.fn();

vi.mock("@/entities/page-publication/model/page-publication.mutations", () => ({
	useUpdatePublicationSettings: () => ({ mutateAsync: updateSettings, isPending: false }),
}));
vi.mock("@/entities/attachment/model/page.mutations", () => ({
	useUploadAttachment: () => ({ mutateAsync: uploadAttachment, isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const emptyTheme: PublicationTheme = {
	logo_attachment_id: null,
	logo_url: null,
	favicon_attachment_id: null,
	favicon_url: null,
	accent_color: null,
};

const publication = (theme: PublicationTheme = emptyTheme): PagePublication => ({
	id: "pub-1",
	page_id: "page-1",
	site_id: "site-1",
	subdomain: "docs",
	parent_publication_id: null,
	path: "/",
	publication_type: "DIRECT",
	include_descendants: true,
	allow_updates: false,
	seo: { title: null, description: null, indexing: false },
	theme,
	published: true,
	published_at: "2026-11-25",
	unpublished_at: null,
	visibility_override: null,
});

const renderDialog = (value: PagePublication | null) =>
	render(
		<PublicationSettingsDialog
			open
			onOpenChange={vi.fn()}
			pageId='page-1'
			workspaceId='ws-1'
			publication={value}
			draftIncludeDescendants
			onDraftIncludeDescendantsChange={vi.fn()}
		/>,
	);

describe("PublicationSettingsDialog theme", () => {
	beforeEach(() => {
		updateSettings.mockReset().mockResolvedValue(undefined);
		uploadAttachment.mockReset().mockResolvedValue({ id: "att-logo" });
		vi.mocked(toast.error).mockReset();
	});

	it("uploads a logo to the workspace and saves it on the site", async () => {
		renderDialog(publication());
		const file = new File(["png"], "logo.png", { type: "image/png" });

		await userEvent.upload(screen.getByLabelText("Upload logo"), file);

		expect(uploadAttachment).toHaveBeenCalledWith({ workspaceId: "ws-1", file });
		expect(updateSettings).toHaveBeenCalledWith({
			siteId: "site-1",
			payload: { logo_attachment_id: "att-logo" },
		});
	});

	it("rejects an image larger than 2 MB without uploading", async () => {
		renderDialog(publication());
		const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], "big.png", { type: "image/png" });

		await userEvent.upload(screen.getByLabelText("Upload favicon"), big);

		expect(uploadAttachment).not.toHaveBeenCalled();
		expect(updateSettings).not.toHaveBeenCalled();
		expect(toast.error).toHaveBeenCalledWith("Use a PNG, JPEG, WebP or GIF image up to 2 MB.");
	});

	it("removes the saved favicon", async () => {
		renderDialog(
			publication({ ...emptyTheme, favicon_attachment_id: "att-icon", favicon_url: "https://cdn.test/icon.png" }),
		);

		await userEvent.click(screen.getByRole("button", { name: "Remove favicon" }));

		expect(updateSettings).toHaveBeenCalledWith({
			siteId: "site-1",
			payload: { favicon_attachment_id: null },
		});
	});

	it("applies a valid hex accent color in lower case and blocks an invalid one", async () => {
		renderDialog(publication());
		const input = screen.getByLabelText("Accent color");
		const apply = screen.getByRole("button", { name: "Apply" });

		await userEvent.type(input, "red");
		expect(apply).toBeDisabled();
		expect(screen.getByText("Use a hex color like #2563eb.")).toBeInTheDocument();

		await userEvent.clear(input);
		await userEvent.type(input, "#E11D48");
		await userEvent.click(apply);

		expect(updateSettings).toHaveBeenCalledWith({
			siteId: "site-1",
			payload: { accent_color: "#e11d48" },
		});
	});

	it("resets the accent color to the default", async () => {
		renderDialog(publication({ ...emptyTheme, accent_color: "#e11d48" }));

		await userEvent.click(screen.getByRole("button", { name: "Reset" }));

		expect(updateSettings).toHaveBeenCalledWith({
			siteId: "site-1",
			payload: { accent_color: null },
		});
	});

	it("disables theme controls before the page is published", () => {
		renderDialog(null);

		for (const button of screen.getAllByRole("button", { name: "Upload" })) {
			expect(button).toBeDisabled();
		}
		expect(screen.getByLabelText("Accent color")).toBeDisabled();
	});
});

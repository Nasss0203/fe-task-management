import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { AttachmentUrlSourceProvider } from "@/entities/page-block/model/attachment-url-source";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { ReadOnlyAudioBlock } from "@/entities/page-block/ui/read-only-block-content";
import { AudioBlockEditor } from "@/widgets/page-block-renderer/ui/audio-block-editor";
import { renderWithClient } from "../utils/test-utils";

const mutate = vi.fn();
const upload = vi.fn();
const createDownloadUrl = vi.fn();

vi.mock("@/entities/page-block/model/page-block.mutations", () => ({
	useUpdatePageBlock: () => ({ mutate }),
}));

vi.mock("@/entities/page/model/page.queries", () => ({
	usePage: () => ({ data: { workspace_id: "w1" } }),
}));

vi.mock("@/entities/attachment/model/page.mutations", () => ({
	useUploadAttachment: () => ({ mutateAsync: upload, isPending: false, isError: false }),
	useCreateAttachmentDownloadUrl: () => ({ mutateAsync: createDownloadUrl, isPending: false }),
}));

vi.mock("@/features/workspace-billing", () => ({
	isPlanLimitError: () => false,
	useFileSizeLimitGuard: () => async () => true,
	usePlanLimitNotifier: () => vi.fn(),
}));

const block = (content: Record<string, unknown>) =>
	({
		id: "b1",
		page_id: "p1",
		type: PageBlockType.AUDIO,
		content,
		style_config: null,
		children: [],
	}) as unknown as PageBlockNode;

describe("AudioBlockEditor", () => {
	beforeEach(() => {
		mutate.mockClear();
		upload.mockReset();
		createDownloadUrl.mockReset();
	});

	it("uploads an audio file and plays it from a signed URL", async () => {
		upload.mockResolvedValue({ id: "a1", fileName: "song.mp3", mimeType: "audio/mpeg" });
		createDownloadUrl.mockResolvedValue({ downloadUrl: "https://cdn.test/song.mp3?sig=1", expiresIn: 300 });
		const { container } = render(<AudioBlockEditor block={block({})} />);

		const input = screen.getByLabelText("Upload audio file");
		expect(input.getAttribute("accept")).toContain("audio/mpeg");
		fireEvent.change(input, {
			target: { files: [new File(["x"], "song.mp3", { type: "audio/mpeg" })] },
		});

		await waitFor(() =>
			expect(mutate).toHaveBeenCalledWith({
				blockId: "b1",
				pageId: "p1",
				content: { url: "", attachmentId: "a1", fileName: "song.mp3", mimeType: "audio/mpeg", caption: "" },
			}),
		);
		expect(upload).toHaveBeenCalledWith(expect.objectContaining({ workspaceId: "w1", pageBlockId: "b1" }));
		await waitFor(() =>
			expect(container.querySelector("audio")?.getAttribute("src")).toBe("https://cdn.test/song.mp3?sig=1"),
		);
	});

	it("saves a pasted http link and rejects other schemes", () => {
		const { container } = render(<AudioBlockEditor block={block({})} />);

		fireEvent.click(screen.getByRole("button", { name: "Embed link" }));
		const field = screen.getByPlaceholderText("Paste a link to an audio file...");
		const embed = screen.getByRole("button", { name: "Embed" });

		fireEvent.change(field, { target: { value: "javascript:alert(1)" } });
		expect(embed).toHaveProperty("disabled", true);

		fireEvent.change(field, { target: { value: "https://example.com/a.mp3" } });
		fireEvent.click(embed);

		expect(mutate).toHaveBeenCalledWith(
			expect.objectContaining({
				content: expect.objectContaining({ url: "https://example.com/a.mp3", attachmentId: null }),
			}),
		);
		expect(container.querySelector("audio")?.getAttribute("src")).toBe("https://example.com/a.mp3");
	});
});

describe("ReadOnlyAudioBlock", () => {
	it("plays an uploaded file through the attachment URL source", async () => {
		const source = {
			scope: "public-site",
			createDownloadUrl: vi.fn().mockResolvedValue({ downloadUrl: "https://cdn.test/a1", expiresIn: 300 }),
		};
		const { container } = renderWithClient(
			<AttachmentUrlSourceProvider value={source}>
				<ReadOnlyAudioBlock block={{ content: { attachmentId: "a1", fileName: "song.mp3", caption: "Intro" }, style_config: null }} />
			</AttachmentUrlSourceProvider>,
		);

		await waitFor(() => expect(container.querySelector("audio")?.getAttribute("src")).toBe("https://cdn.test/a1"));
		expect(source.createDownloadUrl).toHaveBeenCalledWith("a1");
		expect(screen.getByText("Intro")).toBeTruthy();
	});

	it("shows the file name when no URL source is available and a placeholder when empty", () => {
		const { rerender } = renderWithClient(
			<ReadOnlyAudioBlock block={{ content: { attachmentId: "a1", fileName: "song.mp3" }, style_config: null }} />,
		);
		expect(screen.getByText("song.mp3")).toBeTruthy();

		rerender(<ReadOnlyAudioBlock block={{ content: { url: "ftp://x/a.mp3" }, style_config: null }} />);
		expect(screen.getByText("No audio")).toBeTruthy();
	});
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { attachmentApi } from "@/entities/attachment/api/attachment-api";
import {
	UploadProgressBar,
	uploadButtonLabel,
} from "@/widgets/page-block-renderer/ui/upload-progress";

const http = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("@/shared/api/api-client", () => ({ default: http }));

describe("attachmentApi.upload progress", () => {
	it("sends without a timeout and reports progress as whole percents", async () => {
		http.post.mockResolvedValue({ data: { data: { id: "att-1" } } });
		const onProgress = vi.fn();

		await attachmentApi.upload({
			workspaceId: "ws-1",
			pageBlockId: "block-1",
			file: new File(["video"], "clip.mp4", { type: "video/mp4" }),
			onProgress,
		});

		const config = http.post.mock.calls[0][2] as {
			timeout: number;
			onUploadProgress: (event: { progress?: number }) => void;
		};
		config.onUploadProgress({ progress: 0.426 });
		config.onUploadProgress({});

		expect(config.timeout).toBe(0);
		expect(onProgress.mock.calls).toEqual([[43], [0]]);
	});

	it("does not fail when no progress callback is given", async () => {
		http.post.mockResolvedValue({ data: { data: { id: "att-1" } } });

		await attachmentApi.upload({
			workspaceId: "ws-1",
			pageBlockId: "block-1",
			file: new File(["a"], "a.txt"),
		});
		const config = http.post.mock.calls.at(-1)?.[2] as {
			onUploadProgress: (event: { progress?: number }) => void;
		};

		expect(() => config.onUploadProgress({ progress: 0.5 })).not.toThrow();
	});
});

describe("upload progress UI", () => {
	it.each([
		[false, 0, "Upload"],
		[true, 0, "Uploading 0%"],
		[true, 57, "Uploading 57%"],
		[true, 100, "Processing..."],
	])("labels the button (uploading=%s, %s%%) as %s", (isUploading, percent, label) => {
		expect(uploadButtonLabel(isUploading, percent)).toBe(label);
	});

	it("renders an accessible progress bar at the given width", () => {
		render(<UploadProgressBar percent={40} />);

		const bar = screen.getByRole("progressbar", { name: "Upload progress" });
		expect(bar).toHaveAttribute("aria-valuenow", "40");
		expect(bar.firstElementChild).toHaveStyle({ width: "40%" });
	});
});

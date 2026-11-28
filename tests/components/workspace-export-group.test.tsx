import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { WorkspaceExport } from "@/entities/workspace-export/model/workspace-export.types";
import WorkspaceExportGroup from "@/features/workspace-settings/ui/sections/WorkspaceExportGroup";

const api = vi.hoisted(() => ({
	list: vi.fn(),
	request: vi.fn(),
	createDownloadUrl: vi.fn(),
}));
vi.mock("@/entities/workspace-export/api/workspace-export.api", () => ({
	workspaceExportApi: api,
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const DAY = 24 * 60 * 60 * 1000;

const record = (overrides: Partial<WorkspaceExport>): WorkspaceExport => ({
	id: "e1",
	status: "SUCCEEDED",
	fileSize: 622340,
	pageCount: 33,
	databaseCount: 19,
	attachmentCount: 3,
	skippedCount: 3,
	errorMessage: null,
	createdAt: "2026-11-28T10:00:00.000Z",
	startedAt: "2026-11-28T10:00:01.000Z",
	finishedAt: "2026-11-28T10:00:20.000Z",
	expiresAt: new Date(Date.now() + 6 * DAY).toISOString(),
	...overrides,
});

function renderGroup() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<WorkspaceExportGroup workspaceId='ws-1' />
		</QueryClientProvider>,
	);
}

const conflict = (message: string) =>
	new AxiosError("Conflict", "ERR_BAD_REQUEST", undefined, undefined, {
		status: 409,
		statusText: "Conflict",
		headers: {},
		config: { headers: new AxiosHeaders() },
		data: { message },
	});

afterEach(() => {
	vi.clearAllMocks();
	vi.unstubAllGlobals();
});

describe("WorkspaceExportGroup", () => {
	it("lists recent exports and downloads only the ready one", async () => {
		api.list.mockResolvedValue([
			record({}),
			record({ id: "e2", status: "FAILED", errorMessage: "Workspace has more than 5000 pages.", fileSize: null, expiresAt: null }),
			record({ id: "e3", status: "EXPIRED", expiresAt: new Date(Date.now() - DAY).toISOString() }),
		]);
		api.createDownloadUrl.mockResolvedValue({ url: "https://files.example/e1.zip", expiresAt: "" });
		const assign = vi.fn();
		vi.stubGlobal("location", { ...window.location, assign });

		renderGroup();

		const list = await screen.findByRole("list", { name: "Recent exports" });
		expect(within(list).getByText(/33 pages · 19 databases · 3 files · 607\.8 KB · 3 files skipped/)).toBeInTheDocument();
		expect(within(list).getByText("Workspace has more than 5000 pages.")).toBeInTheDocument();
		expect(within(list).getByText("Expired")).toBeInTheDocument();

		const downloads = within(list).getAllByRole("button", { name: /Download export/ });
		expect(downloads).toHaveLength(1);

		await userEvent.click(downloads[0]);
		await waitFor(() => expect(assign).toHaveBeenCalledWith("https://files.example/e1.zip"));
		expect(api.createDownloadUrl).toHaveBeenCalledWith("ws-1", "e1");
	});

	it("disables Export while an export is running", async () => {
		api.list.mockResolvedValue([record({ status: "RUNNING", fileSize: null, expiresAt: null })]);

		renderGroup();

		expect(await screen.findByText("Preparing")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Exporting/ })).toBeDisabled();
		expect(screen.queryByRole("button", { name: /Download export/ })).not.toBeInTheDocument();
	});

	it("starts an export and shows the server message when it is rejected", async () => {
		api.list.mockResolvedValue([]);
		api.request.mockResolvedValueOnce(record({ status: "QUEUED" }));

		renderGroup();

		await userEvent.click(await screen.findByRole("button", { name: "Export" }));
		await waitFor(() => expect(toast.success).toHaveBeenCalled());
		expect(api.request).toHaveBeenCalledWith("ws-1");
		await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));

		api.request.mockRejectedValueOnce(conflict("An export is already in progress"));
		await userEvent.click(screen.getByRole("button", { name: "Export" }));
		await waitFor(() => expect(toast.error).toHaveBeenCalledWith("An export is already in progress"));
	});
});

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	CreatePageDialog,
	type CreatePageLocation,
} from "@/widgets/create-page/ui/create-page-dialog";
import { renderWithClient } from "../utils/test-utils";

const mocks = vi.hoisted(() => ({
	push: vi.fn(),
	toastError: vi.fn(),
	page: {
		create: vi.fn(),
		update: vi.fn(),
		move: vi.fn(),
		moveToTrash: vi.fn(),
		deletePermanently: vi.fn(),
		applyPreset: vi.fn(),
		getPresets: vi.fn(),
	},
	getBlocks: vi.fn(),
	getTeamspaces: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));
vi.mock("@/entities/page/api/page.api", () => ({ pageApi: mocks.page }));
vi.mock("@/entities/page-block/api/page-block.api", () => ({
	pageBlockApi: { getByPage: mocks.getBlocks },
}));
vi.mock("@/entities/teamspace/api/teamspace.api", () => ({
	teamspaceApi: { getByWorkspace: mocks.getTeamspaces },
}));
vi.mock("@/widgets/page-block-editor/ui/page-block-list", () => ({
	PageBlockList: ({ pageId }: { pageId: string }) => (
		<div>Content of {pageId}</div>
	),
}));

const page = { id: "page-1", workspace_id: "ws-1", title: "" };
const parent: CreatePageLocation = {
	teamspaceId: "team-1",
	parentPage: { id: "parent-1", title: "Roadmap", icon: null },
};

function Harness({
	workspaceId = "ws-1",
	defaultLocation,
}: {
	workspaceId?: string | null;
	defaultLocation?: CreatePageLocation;
}) {
	const [open, setOpen] = useState(true);
	return (
		<>
			<button type='button' onClick={() => setOpen(true)}>
				Reopen
			</button>
			<CreatePageDialog
				open={open}
				onOpenChange={setOpen}
				workspaceId={workspaceId ?? undefined}
				defaultLocation={defaultLocation}
			/>
		</>
	);
}

const titleInput = () => screen.getByPlaceholderText("New page");
const startWriting = () =>
	screen.getByRole("button", { name: "Click here to start writing" });
const openFullPage = () =>
	screen.getByRole("button", { name: "Open as full page" });
const waitForClose = () =>
	waitFor(() =>
		expect(screen.queryByPlaceholderText("New page")).not.toBeInTheDocument(),
	);

beforeEach(() => {
	vi.resetAllMocks();
	mocks.page.create.mockResolvedValue(page);
	mocks.page.update.mockResolvedValue(page);
	mocks.page.getPresets.mockResolvedValue([
		{ key: "empty", title: "Empty page", icon: "📄" },
		{ key: "todo-list", title: "To-do list", icon: "✅" },
	]);
	mocks.getBlocks.mockResolvedValue([]);
	mocks.getTeamspaces.mockResolvedValue([
		{ id: "team-1", workspaceId: "ws-1", name: "Design", icon: null },
	]);
});

describe("creating a page", () => {
	it("creates the page from the typed title without asking for a save", async () => {
		const user = userEvent.setup();
		renderWithClient(<Harness defaultLocation={parent} />);
		await user.type(titleInput(), "  Launch plan ");
		expect(mocks.page.create).not.toHaveBeenCalled();

		await waitFor(() => expect(mocks.page.create).toHaveBeenCalledTimes(1), {
			timeout: 2500,
		});
		expect(mocks.page.create).toHaveBeenCalledWith({
			workspace_id: "ws-1",
			teamspace_id: "team-1",
			parent_page_id: "parent-1",
			title: "Launch plan",
		});
		expect(await screen.findByText("Content of page-1")).toBeInTheDocument();
		expect(mocks.page.update).not.toHaveBeenCalled();
	});

	it("creates one page when two actions need it at the same time", async () => {
		const user = userEvent.setup();
		let finish!: (value: typeof page) => void;
		mocks.page.create.mockReturnValue(
			new Promise((resolve) => {
				finish = resolve;
			}),
		);
		renderWithClient(<Harness />);
		await user.click(startWriting());
		expect(
			await screen.findByRole("button", { name: "Creating page..." }),
		).toBeDisabled();
		await user.type(titleInput(), "Notes");
		await user.click(openFullPage());
		finish(page);

		await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/page/page-1"));
		expect(mocks.page.create).toHaveBeenCalledTimes(1);
		expect(mocks.page.update).toHaveBeenCalledWith("page-1", { title: "Notes" });
	});

	it("reports a failed creation and allows another try", async () => {
		const user = userEvent.setup();
		mocks.page.create.mockRejectedValueOnce(new Error("Offline"));
		renderWithClient(<Harness />);
		await user.click(startWriting());
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith(
				"Unable to create page. Please try again.",
			),
		);
		await user.click(startWriting());
		expect(await screen.findByText("Content of page-1")).toBeInTheDocument();
		expect(mocks.page.create).toHaveBeenCalledTimes(2);
	});

	it("does not create a page without a workspace", async () => {
		const user = userEvent.setup();
		renderWithClient(<Harness workspaceId={null} />);
		await user.click(startWriting());
		await user.click(openFullPage());
		expect(mocks.page.create).not.toHaveBeenCalled();
		expect(mocks.push).not.toHaveBeenCalled();
		expect(titleInput()).toBeInTheDocument();
	});
});

describe("closing the dialog", () => {
	it("does not create a page when nothing was typed", async () => {
		const user = userEvent.setup();
		renderWithClient(<Harness />);
		await user.type(titleInput(), "   ");
		await user.keyboard("{Escape}");
		await waitForClose();
		expect(mocks.page.create).not.toHaveBeenCalled();
	});

	it("saves the title on Enter and starts empty the next time", async () => {
		const user = userEvent.setup();
		renderWithClient(<Harness />);
		await user.type(titleInput(), "Meeting{Enter}");
		await waitForClose();
		await waitFor(() =>
			expect(mocks.page.create).toHaveBeenCalledWith(
				expect.objectContaining({ title: "Meeting", teamspace_id: null }),
			),
		);
		expect(mocks.page.moveToTrash).not.toHaveBeenCalled();

		await user.click(screen.getByRole("button", { name: "Reopen" }));
		expect(titleInput()).toHaveValue("");
		expect(startWriting()).toBeInTheDocument();
	});

	it("removes a page that has no title or content", async () => {
		const user = userEvent.setup();
		mocks.page.moveToTrash.mockResolvedValue(undefined);
		mocks.page.deletePermanently.mockResolvedValue(undefined);
		renderWithClient(<Harness />);
		await user.click(startWriting());
		await screen.findByText("Content of page-1");
		await user.keyboard("{Escape}");
		await waitFor(() =>
			expect(mocks.page.deletePermanently).toHaveBeenCalledWith("page-1", "ws-1"),
		);
		expect(mocks.page.moveToTrash).toHaveBeenCalledWith("page-1", "ws-1");
		expect(mocks.page.moveToTrash.mock.invocationCallOrder[0]).toBeLessThan(
			mocks.page.deletePermanently.mock.invocationCallOrder[0],
		);
	});

	it("does not delete an empty page permanently when trashing it fails", async () => {
		const user = userEvent.setup();
		mocks.page.moveToTrash.mockRejectedValue(new Error("Forbidden"));
		renderWithClient(<Harness />);
		await user.click(startWriting());
		await screen.findByText("Content of page-1");
		await user.keyboard("{Escape}");
		await waitFor(() => expect(mocks.page.moveToTrash).toHaveBeenCalled());
		await waitForClose();
		expect(mocks.page.deletePermanently).not.toHaveBeenCalled();
	});

	it.each([
		["a title", "Draft", []],
		["content", "", [{ id: "block-1", pageId: "page-1", parentBlockId: null, type: "PARAGRAPH", content: {}, position: "1" }]],
	])("keeps a page that has %s", async (_name, title, blocks) => {
		const user = userEvent.setup();
		mocks.getBlocks.mockResolvedValue(blocks);
		renderWithClient(<Harness />);
		await user.click(startWriting());
		await screen.findByText("Content of page-1");
		if (title) await user.type(titleInput(), title);
		await user.keyboard("{Escape}");
		await waitForClose();
		if (title) {
			await waitFor(() =>
				expect(mocks.page.update).toHaveBeenCalledWith("page-1", { title }),
			);
		}
		expect(mocks.page.moveToTrash).not.toHaveBeenCalled();
	});
});

describe("saving a title again after a failed save", () => {
	const titleError =
		"Unable to save the page title. Try again or rename the page.";

	const failedSave = async (user: ReturnType<typeof userEvent.setup>) => {
		mocks.page.update.mockRejectedValueOnce(new Error("Offline"));
		renderWithClient(<Harness />);
		await user.click(startWriting());
		await screen.findByText("Content of page-1");
		await user.type(titleInput(), "Budget");
	};

	it("saves it when the dialog closes after a failed autosave", async () => {
		const user = userEvent.setup();
		await failedSave(user);
		await waitFor(() => expect(mocks.page.update).toHaveBeenCalledTimes(1), {
			timeout: 2500,
		});
		expect(mocks.toastError).not.toHaveBeenCalled();
		await user.keyboard("{Escape}");
		await waitForClose();
		await waitFor(() => expect(mocks.page.update).toHaveBeenCalledTimes(2));
		expect(mocks.page.update).toHaveBeenLastCalledWith("page-1", {
			title: "Budget",
		});
		expect(mocks.toastError).not.toHaveBeenCalled();
	});

	it("reports a title that cannot be saved when the dialog closes", async () => {
		const user = userEvent.setup();
		await failedSave(user);
		await user.keyboard("{Enter}");
		await waitForClose();
		await waitFor(() =>
			expect(mocks.toastError.mock.calls).toEqual([[titleError]]),
		);
		expect(mocks.page.moveToTrash).not.toHaveBeenCalled();
	});

	it("saves it again when it fails after the dialog was closed", async () => {
		const user = userEvent.setup();
		let fail!: (error: Error) => void;
		mocks.page.update.mockReturnValueOnce(
			new Promise((_resolve, reject) => {
				fail = reject;
			}),
		);
		renderWithClient(<Harness />);
		await user.click(startWriting());
		await screen.findByText("Content of page-1");
		await user.type(titleInput(), "Budget");
		await waitFor(() => expect(mocks.page.update).toHaveBeenCalledTimes(1), {
			timeout: 2500,
		});
		await user.keyboard("{Escape}");
		await waitForClose();
		expect(mocks.page.update).toHaveBeenCalledTimes(1);

		fail(new Error("Offline"));
		await waitFor(() => expect(mocks.page.update).toHaveBeenCalledTimes(2));
		expect(mocks.page.update).toHaveBeenLastCalledWith("page-1", {
			title: "Budget",
		});
	});

	it("keeps the last title when it is changed back during a save", async () => {
		const user = userEvent.setup();
		let finish!: (value: typeof page) => void;
		renderWithClient(<Harness />);
		await user.type(titleInput(), "A");
		await screen.findByText("Content of page-1", undefined, { timeout: 2500 });
		mocks.page.update.mockReturnValueOnce(
			new Promise((resolve) => {
				finish = resolve;
			}),
		);
		await user.type(titleInput(), "B");
		await waitFor(
			() =>
				expect(mocks.page.update).toHaveBeenLastCalledWith("page-1", {
					title: "AB",
				}),
			{ timeout: 2500 },
		);
		await user.type(titleInput(), "{Backspace}{Enter}");
		await waitForClose();
		finish(page);
		await waitFor(() =>
			expect(mocks.page.update.mock.calls).toEqual([
				["page-1", { title: "AB" }],
				["page-1", { title: "A" }],
			]),
		);
	});

	it("saves it before opening the full page on the second try", async () => {
		const user = userEvent.setup();
		await failedSave(user);
		await user.click(openFullPage());
		await waitFor(() => expect(mocks.page.update).toHaveBeenCalledTimes(1));
		await waitFor(() =>
			expect(mocks.toastError.mock.calls).toEqual([[titleError]]),
		);
		expect(mocks.push).not.toHaveBeenCalled();

		await user.click(openFullPage());
		await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/page/page-1"));
		expect(mocks.page.update).toHaveBeenCalledTimes(2);
	});

	it("saves it before opening the page when a template is chosen again", async () => {
		const user = userEvent.setup();
		await failedSave(user);
		const empty = screen.getByRole("button", { name: /Empty page/ });
		await user.click(empty);
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith(
				"Unable to apply this template. Please try again.",
			),
		);
		await user.click(empty);
		await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/page/page-1"));
		expect(mocks.page.update).toHaveBeenCalledTimes(2);
	});
});

describe("choosing a starting template", () => {
	it("applies the template, saves the title and opens the page", async () => {
		const user = userEvent.setup();
		mocks.page.applyPreset.mockResolvedValue(undefined);
		renderWithClient(<Harness />);
		await user.click(startWriting());
		await screen.findByText("Content of page-1");
		await user.type(titleInput(), "Chores");
		const section = screen.getByRole("region", { name: "Start with" });
		await user.click(within(section).getByRole("button", { name: /To-do list/ }));

		await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/page/page-1"));
		expect(mocks.page.applyPreset).toHaveBeenCalledWith("page-1", "todo-list");
		expect(mocks.page.update).toHaveBeenCalledWith("page-1", { title: "Chores" });
		await waitForClose();
	});

	it("opens an empty page without applying a template", async () => {
		const user = userEvent.setup();
		renderWithClient(<Harness />);
		await user.click(await screen.findByRole("button", { name: /Empty page/ }));
		await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/page/page-1"));
		expect(mocks.page.applyPreset).not.toHaveBeenCalled();
	});

	it("stays open when the template cannot be applied", async () => {
		const user = userEvent.setup();
		mocks.page.applyPreset.mockRejectedValue(new Error("Conflict"));
		renderWithClient(<Harness />);
		await user.click(await screen.findByRole("button", { name: /To-do list/ }));
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith(
				"Unable to apply this template. Please try again.",
			),
		);
		expect(mocks.push).not.toHaveBeenCalled();
		expect(titleInput()).toBeInTheDocument();
	});

	it("does not apply a template when the page cannot be created", async () => {
		const user = userEvent.setup();
		mocks.page.create.mockRejectedValue(new Error("Forbidden"));
		renderWithClient(<Harness />);
		await user.click(await screen.findByRole("button", { name: /To-do list/ }));
		await waitFor(() => expect(mocks.toastError).toHaveBeenCalledTimes(1));
		expect(mocks.page.applyPreset).not.toHaveBeenCalled();
		expect(mocks.push).not.toHaveBeenCalled();
	});

	it("hides the templates once the page has content", async () => {
		const user = userEvent.setup();
		mocks.getBlocks.mockResolvedValue([
			{ id: "block-1", pageId: "page-1", parentBlockId: null, type: "PARAGRAPH", content: {}, position: "1" },
		]);
		renderWithClient(<Harness />);
		expect(await screen.findByRole("region", { name: "Start with" })).toBeInTheDocument();
		await user.click(startWriting());
		await screen.findByText("Content of page-1");
		expect(screen.queryByRole("region", { name: "Start with" })).not.toBeInTheDocument();
	});
});

describe("choosing where the page goes", () => {
	const choose = async (
		user: ReturnType<typeof userEvent.setup>,
		from: string,
		to: string,
	) => {
		await user.click(screen.getByRole("button", { name: `Add to ${from}` }));
		await user.click(await screen.findByRole("menuitem", { name: to }));
	};

	it("creates the page in the chosen teamspace without moving it", async () => {
		const user = userEvent.setup();
		renderWithClient(<Harness />);
		await choose(user, "Private", "Design");
		expect(screen.getByRole("button", { name: "Add to Design" })).toBeInTheDocument();
		await user.click(startWriting());
		await waitFor(() =>
			expect(mocks.page.create).toHaveBeenCalledWith(
				expect.objectContaining({ teamspace_id: "team-1", parent_page_id: null }),
			),
		);
		expect(mocks.page.move).not.toHaveBeenCalled();
	});

	it("moves a page that already exists", async () => {
		const user = userEvent.setup();
		mocks.page.move.mockResolvedValue(page);
		renderWithClient(<Harness defaultLocation={parent} />);
		await user.click(startWriting());
		await screen.findByText("Content of page-1");
		await choose(user, "Roadmap", "Private");
		await waitFor(() =>
			expect(mocks.page.move).toHaveBeenLastCalledWith("page-1", "ws-1", {
				teamspace_id: null,
				parent_page_id: null,
			}),
		);
		await choose(user, "Private", "Roadmap");
		await waitFor(() =>
			expect(mocks.page.move).toHaveBeenLastCalledWith("page-1", "ws-1", {
				teamspace_id: "team-1",
				parent_page_id: "parent-1",
			}),
		);
	});

	it("shows the old place again when moving fails", async () => {
		const user = userEvent.setup();
		mocks.page.move.mockRejectedValue(new Error("Forbidden"));
		renderWithClient(<Harness />);
		await user.click(startWriting());
		await screen.findByText("Content of page-1");
		await choose(user, "Private", "Design");
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith(
				"Unable to move page. Please try again.",
			),
		);
		expect(screen.getByRole("button", { name: "Add to Private" })).toBeInTheDocument();
	});
});

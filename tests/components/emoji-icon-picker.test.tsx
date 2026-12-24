import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Teamspace } from "@/entities/teamspace/model/teamspace.types";
import { pageKeys } from "@/entities/page/model/page.queries";
import { PageHeader } from "@/entities/page/ui/page-surface";
import { EditablePageIcon } from "@/features/page/ui/editable-page-icon";
import { TeamspaceGeneralTab } from "@/features/teamspace/manage-teamspace/ui/teamspace-general-tab";
import { stubEmojiPickerLayout } from "../utils/emoji-picker";
import { renderWithClient } from "../utils/test-utils";

const mocks = vi.hoisted(() => ({
	toast: { success: vi.fn(), error: vi.fn() },
	updatePage: vi.fn(),
	updateTeamspace: vi.fn(),
	loadFails: false,
}));

vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("@/entities/page/api/page.api", () => ({
	pageApi: { update: mocks.updatePage },
}));
vi.mock("@/entities/teamspace/api/teamspace.api", () => ({
	teamspaceApi: { update: mocks.updateTeamspace },
}));
vi.mock("@/shared/lib/emoji-data", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/shared/lib/emoji-data")>();
	return {
		...actual,
		loadEmojiData: (locale: string) =>
			mocks.loadFails ? Promise.reject(new Error("Offline")) : actual.loadEmojiData(locale),
	};
});

beforeEach(() => {
	vi.resetAllMocks();
	mocks.loadFails = false;
	stubEmojiPickerLayout();
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

async function openPicker(name: string) {
	const user = userEvent.setup();
	await user.click(screen.getByRole("button", { name }));
	const picker = await screen.findByRole("dialog", { name: "Pick an icon" });
	return { user, picker, search: await within(picker).findByRole("searchbox", { name: "Search emoji" }) };
}

describe("page icon", () => {
	const renderIcon = (icon: string | null) =>
		renderWithClient(<EditablePageIcon pageId='page-1' workspaceId='ws-1' icon={icon} />);
	const trigger = () => screen.getByRole("button", { name: "Change page icon" });

	it("shows the picked emoji before the server answers and refreshes every page list", async () => {
		let finish!: (page: unknown) => void;
		mocks.updatePage.mockReturnValue(new Promise((resolve) => (finish = resolve)));
		const { queryClient } = renderIcon(null);
		const invalidate = vi.spyOn(queryClient, "invalidateQueries");
		expect(trigger()).toHaveTextContent("📄");

		const { user, picker, search } = await openPicker("Change page icon");
		expect(within(picker).queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
		await user.click(search);
		await user.paste("rocket");
		await user.click(await within(picker).findByRole("gridcell", { name: "Rocket" }));

		await waitFor(() => expect(trigger()).toHaveTextContent("🚀"));
		expect(mocks.updatePage.mock.calls).toEqual([["page-1", { icon: "🚀" }]]);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		await act(async () => finish({ id: "page-1" }));
		expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual(
			expect.arrayContaining([
				pageKeys.byWorkspace("ws-1"),
				pageKeys.detail("page-1"),
				pageKeys.favorites("ws-1"),
				pageKeys.recentVisits("ws-1"),
				pageKeys.mentionTitles("ws-1", []),
			]),
		);
	});

	it("goes back to the previous icon when saving fails", async () => {
		mocks.updatePage.mockRejectedValue(new Error("Offline"));
		renderIcon("🎯");
		const { user, picker } = await openPicker("Change page icon");
		await user.click(within(picker).getByRole("button", { name: "Remove" }));
		await waitFor(() =>
			expect(mocks.toast.error).toHaveBeenCalledWith("Could not update the page icon."),
		);
		expect(mocks.updatePage).toHaveBeenCalledWith("page-1", { icon: null });
		expect(trigger()).toHaveTextContent("🎯");
	});

	it("picks the highlighted emoji with the keyboard", async () => {
		mocks.updatePage.mockResolvedValue({ id: "page-1" });
		renderIcon(null);
		const { user, picker, search } = await openPicker("Change page icon");
		await user.click(search);
		await user.paste("bullseye");
		await waitFor(() => expect(within(picker).getAllByRole("gridcell")).toHaveLength(1));
		await user.keyboard("{ArrowDown}");
		await within(picker).findByRole("gridcell", { name: "Bullseye", selected: true });
		await user.keyboard("{Enter}");
		await waitFor(() =>
			expect(mocks.updatePage.mock.calls).toEqual([["page-1", { icon: "🎯" }]]),
		);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("offers one tab per topic and turns them off while searching", async () => {
		renderIcon(null);
		const { user, picker, search } = await openPicker("Change page icon");
		const tabs = within(picker).getByRole("group", { name: "Emoji categories" });
		const flags = await within(tabs).findByRole("button", { name: "Flags" });
		expect(within(tabs).getAllByRole("button")).toHaveLength(9);
		expect(within(tabs).getByRole("button", { current: true })).toHaveAccessibleName(
			"Smileys & emotion",
		);
		await user.click(flags);
		expect(search).toHaveFocus();
		await user.paste("rocket");
		expect(flags).toBeDisabled();
		await user.clear(search);
		expect(flags).toBeEnabled();
	});

	it("says so when nothing matches or the emoji cannot be loaded", async () => {
		const { unmount } = renderIcon(null);
		const { user, picker, search } = await openPicker("Change page icon");
		await user.click(search);
		await user.paste("zzzz");
		expect(await within(picker).findByText("No emoji found.")).toBeVisible();
		unmount();

		mocks.loadFails = true;
		vi.spyOn(console, "error").mockImplementation(() => {});
		renderIcon(null);
		const again = await openPicker("Change page icon");
		expect(
			await within(again.picker).findByText("Could not load emoji. Close this and try again."),
		).toBeVisible();
	});

	it("is plain text for people who cannot edit the page", () => {
		renderWithClient(<PageHeader icon='🎯' title='Plan' />);
		expect(screen.getByText("🎯")).toBeVisible();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});
});

describe("teamspace icon", () => {
	const teamspace = {
		id: "ts-1",
		workspaceId: "ws-1",
		name: "Design",
		description: null,
		icon: "🎨",
		visibility: "OPEN",
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
	} satisfies Teamspace;

	it("keeps the pick as a draft until saved", async () => {
		mocks.updateTeamspace.mockResolvedValue(teamspace);
		renderWithClient(<TeamspaceGeneralTab teamspace={teamspace} canManage onArchived={vi.fn()} />);
		const { user, picker, search } = await openPicker("Change icon");
		await user.click(search);
		await user.paste("rocket");
		await user.click(await within(picker).findByRole("gridcell", { name: "Rocket" }));
		expect(screen.getByRole("button", { name: "Change icon" })).toHaveTextContent("🚀");
		expect(mocks.updateTeamspace).not.toHaveBeenCalled();
		await user.click(screen.getByRole("button", { name: /^Save/ }));
		await waitFor(() =>
			expect(mocks.updateTeamspace).toHaveBeenCalledWith(
				"ts-1",
				expect.objectContaining({ icon: "🚀" }),
			),
		);
	});

	it("cannot be opened without permission", () => {
		renderWithClient(
			<TeamspaceGeneralTab teamspace={teamspace} canManage={false} onArchived={vi.fn()} />,
		);
		expect(screen.getByRole("button", { name: "Change icon" })).toBeDisabled();
	});
});

import React, { type PropsWithChildren } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pageShareApi } from "@/entities/page-share/api/page-share.api";
import type {
	PageShareMember,
	SharedPage,
} from "@/entities/page-share/model/page-share.types";
import { PeopleWithAccess } from "@/features/page-share/ui/PeopleWithAccess";
import { SidebarProvider } from "@/widgets/workspace-sidebar/ui/sidebar";
import { NavSharedPages } from "@/widgets/workspace-sidebar/ui/nav-shared-pages";

import { renderWithIntl } from "../utils/render-with-intl";

const push = vi.fn();
vi.mock("next/navigation", () => ({
	useRouter: () => ({ push, replace: vi.fn() }),
	usePathname: () => "/page/shared-root",
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/features/auth/model/use-user", () => ({
	useUser: () => ({ user: { id: "owner", email: "owner@example.test" } }),
}));

const guestShare = {
	id: "share-guest",
	userId: "guest",
	accessLevel: "VIEWER",
	status: "ACCEPTED",
	user: { id: "guest", email: "guest@example.test", username: "guest" },
} as unknown as PageShareMember;

function sharedPage(id: string, parent: string | null, shareId: string | null): SharedPage {
	return {
		id,
		workspace_id: "ws",
		teamspace_id: null,
		parent_page_id: parent,
		title: id,
		slug: null,
		icon: null,
		cover_url: null,
		accessLevel: "VIEWER",
		shareId,
	};
}

let client: QueryClient;
function wrapper({ children }: PropsWithChildren) {
	return (
		<QueryClientProvider client={client}>
			<SidebarProvider>{children}</SidebarProvider>
		</QueryClientProvider>
	);
}

beforeEach(() => {
	client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
});

afterEach(() => {
	vi.restoreAllMocks();
	push.mockReset();
});

describe("PeopleWithAccess remove", () => {
	it("lets a manager remove someone from the page", async () => {
		const onRemove = vi.fn();
		renderWithIntl(
			<PeopleWithAccess
				shares={[guestShare]}
				effectiveAccessLevel='FULL_ACCESS'
				canManage
				isPending={false}
				isError={false}
				isUpdating={false}
				isUpdateError={false}
				onChangeAccess={vi.fn()}
				onRemove={onRemove}
			/>,
			{ wrapper },
		);

		const row = screen.getByText("guest@example.test").closest("div.flex.min-h-11") as HTMLElement;
		await userEvent.click(within(row).getByRole("button"));
		await userEvent.click(await screen.findByRole("menuitem", { name: /Remove/ }));

		expect(onRemove).toHaveBeenCalledWith("share-guest");
	});
});

describe("NavSharedPages leave", () => {
	it("leaves a shared page after confirming and goes home when it was open", async () => {
		vi.spyOn(pageShareApi, "getSharedWithMePages").mockResolvedValue([
			sharedPage("shared-root", null, "share-1"),
			sharedPage("shared-child", "shared-root", null),
		]);
		const remove = vi.spyOn(pageShareApi, "removePageShare").mockResolvedValue();

		renderWithIntl(<NavSharedPages activePageId='shared-root' />, { wrapper });

		const actions = await screen.findAllByRole("button", { name: "More page actions" });
		expect(actions).toHaveLength(1);
		await userEvent.click(actions[0]);
		await userEvent.click(await screen.findByRole("menuitem", { name: "Leave page" }));

		const dialog = await screen.findByRole("alertdialog");
		expect(within(dialog).getByText('Leave "shared-root"?')).toBeInTheDocument();
		await userEvent.click(within(dialog).getByRole("button", { name: "Leave page" }));

		await waitFor(() => expect(remove).toHaveBeenCalledWith("share-1"));
		await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"));
	});
});

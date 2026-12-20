import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Page } from "@/entities/page/model/page.types";
import { PageLockedNotice } from "@/features/page/lock-page/ui/page-locked-notice";

const setPageLock = vi.hoisted(() => vi.fn());

vi.mock("@/entities/page/model/page.mutations", () => ({
	useSetPageLock: () => ({ mutate: setPageLock, isPending: false }),
}));

const page = { id: "page-1", title: "Plan", workspace_id: "ws" } as Page;

describe("PageLockedNotice", () => {
	beforeEach(() => {
		setPageLock.mockReset();
	});

	it("renders nothing on an unlocked page", () => {
		const { container } = render(<PageLockedNotice page={page} />);

		expect(container).toBeEmptyDOMElement();
	});

	it("tells an editor the page is locked without offering Unlock", () => {
		render(<PageLockedNotice page={{ ...page, isLocked: true }} />);

		expect(screen.getByRole("status")).toHaveTextContent("This page is locked");
		expect(screen.queryByRole("button", { name: "Unlock" })).toBeNull();
	});

	it("lets someone with full access unlock the page", async () => {
		render(
			<PageLockedNotice page={{ ...page, isLocked: true, canLock: true }} />,
		);

		await userEvent.click(screen.getByRole("button", { name: "Unlock" }));

		expect(setPageLock).toHaveBeenCalledWith(
			{ pageId: "page-1", workspaceId: "ws", locked: false },
			expect.any(Object),
		);
	});
});

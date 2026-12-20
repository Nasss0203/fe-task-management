import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Notification } from "@/entities/notification/model/notification.types";
import { InboxFlyout } from "@/widgets/workspace-sidebar/ui/inbox-flyout";
import { InboxSidebar } from "@/widgets/workspace-sidebar/ui/inbox-sidebar";

const api = vi.hoisted(() => ({
	getNotifications: vi.fn(),
	getUnreadCount: vi.fn(),
	markAsRead: vi.fn(),
	markAllAsRead: vi.fn(),
}));
vi.mock("@/entities/notification/api/notification.api", () => ({
	notificationApi: api,
}));
vi.mock("next/link", () => ({
	default: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
		<a
			href={href}
			{...props}
			onClick={(event) => {
				(props as { onClick?: (e: unknown) => void }).onClick?.(event);
				event.preventDefault();
			}}
		>
			{children}
		</a>
	),
}));

const notification = (overrides: Partial<Notification>): Notification => ({
	id: "n-1",
	receiverId: "user-1",
	senderType: "SYSTEM",
	actorId: null,
	sourceType: "page",
	sourceId: "p-1",
	workspaceId: "ws-1",
	type: "page.access.approved",
	title: "Access approved",
	message: null,
	actionUrl: "/page/p-1",
	metadata: null,
	readAt: null,
	archivedAt: null,
	createdAt: new Date().toISOString(),
	updatedAt: new Date().toISOString(),
	...overrides,
});

function renderInbox(props: { unreadCount?: number; onNavigate?: () => void } = {}) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<InboxSidebar unreadCount={props.unreadCount ?? 0} onNavigate={props.onNavigate} />
		</QueryClientProvider>,
	);
}

afterEach(() => vi.clearAllMocks());

describe("InboxSidebar", () => {
	it("switches between All and Unread and shows the unread count on the tab", async () => {
		api.getNotifications.mockResolvedValue([notification({})]);
		renderInbox({ unreadCount: 120 });

		expect(await screen.findByText("Access approved")).toBeInTheDocument();
		expect(api.getNotifications).toHaveBeenLastCalledWith({ limit: 30 }, undefined);

		const unreadTab = screen.getByRole("tab", { name: /Unread/ });
		expect(unreadTab).toHaveTextContent("99+");

		await userEvent.click(unreadTab);

		expect(unreadTab).toHaveAttribute("aria-selected", "true");
		await waitFor(() =>
			expect(api.getNotifications).toHaveBeenLastCalledWith(
				{ unreadOnly: true, limit: 30 },
				undefined,
			),
		);
	});

	it("combines the Unread tab with a category and clears the category from its chip", async () => {
		api.getNotifications.mockResolvedValue([]);
		renderInbox({ unreadCount: 0 });

		expect(screen.getByRole("tab", { name: "Unread" })).toHaveTextContent(/^Unread$/);
		expect(screen.getByRole("button", { name: "Mark all as read" })).toBeDisabled();

		await userEvent.click(screen.getByRole("tab", { name: "Unread" }));
		await userEvent.click(screen.getByRole("button", { name: "Filter notifications" }));
		await userEvent.click(await screen.findByRole("menuitem", { name: "Comments" }));

		await waitFor(() =>
			expect(api.getNotifications).toHaveBeenLastCalledWith(
				{ unreadOnly: true, sourceType: "comment", limit: 30 },
				undefined,
			),
		);
		expect(await screen.findByText("You're all caught up")).toBeInTheDocument();

		await userEvent.click(screen.getByRole("button", { name: "Clear Comments filter" }));
		await waitFor(() =>
			expect(api.getNotifications).toHaveBeenLastCalledWith(
				{ unreadOnly: true, limit: 30 },
				undefined,
			),
		);
	});

	it("reports navigation only when a notification link is followed", async () => {
		api.getNotifications.mockResolvedValue([
			notification({}),
			notification({ id: "n-2", title: "System notice", actionUrl: null, sourceType: "system", type: "system.announcement" }),
		]);
		api.markAsRead.mockResolvedValue({});
		const onNavigate = vi.fn();
		renderInbox({ unreadCount: 2, onNavigate });

		await userEvent.click(await screen.findByRole("button", { name: /System notice/ }));
		expect(onNavigate).not.toHaveBeenCalled();

		await userEvent.click(screen.getAllByRole("button", { name: "Mark as read" })[0]);
		expect(onNavigate).not.toHaveBeenCalled();

		await userEvent.click(screen.getByRole("link", { name: /Access approved/ }));
		expect(onNavigate).toHaveBeenCalledTimes(1);
	});
});

describe("InboxFlyout", () => {
	const layout = (open: boolean, onClose: () => void) => (
		<div>
			<button type='button'>Page content</button>
			<div data-slot='sidebar-container'>
				<button type='button'>Sidebar item</button>
				<InboxFlyout open={open} onClose={onClose}>
					<button type='button'>Inside inbox</button>
				</InboxFlyout>
			</div>
		</div>
	);

	function renderFlyout() {
		const onClose = vi.fn();
		const view = render(layout(true, onClose));
		return { onClose, ...view };
	}

	it("closes on Escape and on a click outside the sidebar, but not inside it", async () => {
		const { onClose } = renderFlyout();

		expect(screen.getByRole("complementary", { name: "Inbox" })).toHaveAttribute("data-state", "open");

		await userEvent.click(screen.getByRole("button", { name: "Inside inbox" }));
		await userEvent.click(screen.getByRole("button", { name: "Sidebar item" }));
		expect(onClose).not.toHaveBeenCalled();

		await userEvent.click(screen.getByRole("button", { name: "Page content" }));
		expect(onClose).toHaveBeenLastCalledWith("outside");

		await userEvent.keyboard("{Escape}");
		expect(onClose).toHaveBeenLastCalledWith("escape");
	});

	it("ignores Escape while a menu is open above it", async () => {
		const { onClose } = renderFlyout();
		const menu = document.createElement("div");
		menu.setAttribute("role", "menu");
		document.body.appendChild(menu);

		await userEvent.keyboard("{Escape}");

		expect(onClose).not.toHaveBeenCalled();
		menu.remove();
	});

	it("plays the closing state before unmounting", async () => {
		const { rerender, onClose } = renderFlyout();
		rerender(layout(false, onClose));

		expect(screen.getByRole("complementary", { name: "Inbox" })).toHaveAttribute("data-state", "closed");

		await waitFor(() =>
			expect(screen.queryByRole("complementary", { name: "Inbox" })).not.toBeInTheDocument(),
		);
	});
});

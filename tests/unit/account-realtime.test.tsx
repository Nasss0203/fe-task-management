import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RealtimeEvent } from "@/shared/realtime";
import { billingKeys } from "@/entities/billing/model/billing.queries";
import { useBillingRealtime } from "@/entities/billing/model/billing.realtime";
import { creatorKeys } from "@/entities/creator/model/creator.queries";
import { useGoogleCalendarSyncRealtime } from "@/entities/database/model/google-calendar-sync.realtime";
import { templateKeys } from "@/entities/template/model/template.queries";
import { useTemplatePurchaseRealtime } from "@/entities/template/model/template.realtime";
import { workspaceKeys } from "@/entities/workspace/model/workspace.queries";
import { workspaceExportKeys } from "@/entities/workspace-export/model/workspace-export.queries";
import { useWorkspaceExportRealtime } from "@/entities/workspace-export/model/workspace-export.realtime";

const roomListeners = vi.hoisted(
	() => new Map<string, (event: RealtimeEvent) => void>(),
);

vi.mock("@/shared/realtime", () => ({
	REALTIME_RESYNC: "realtime.resync",
	useRealtimeRoom: (
		room: string | null | undefined,
		onEvent: (event: RealtimeEvent) => void,
	) => {
		if (room) roomListeners.set(room, onEvent);
	},
}));

function render(hook: () => void) {
	const queryClient = new QueryClient();
	const invalidate = vi.spyOn(queryClient, "invalidateQueries");
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	renderHook(hook, { wrapper });
	return invalidate;
}

function send(room: string, type: string, payload: Record<string, unknown> = {}) {
	roomListeners.get(room)?.({ room, type, payload });
}

function invalidatedKeys(invalidate: ReturnType<typeof render>) {
	return invalidate.mock.calls.map(([filters]) => filters?.queryKey);
}

describe("billing, export, calendar and template realtime", () => {
	beforeEach(() => roomListeners.clear());

	it("refreshes billing when the workspace plan changes", () => {
		const invalidate = render(() => useBillingRealtime("ws-1"));

		send("workspace:ws-1", "workspace.billing-changed", { workspaceId: "ws-1" });

		expect(invalidatedKeys(invalidate)).toEqual([
			billingKeys.all,
			workspaceKeys.all,
		]);
	});

	it("refreshes the workspace list for a plan change without reloading access or details", () => {
		const queryClient = new QueryClient();
		queryClient.setQueryData(workspaceKeys.all, []);
		queryClient.setQueryData(workspaceKeys.access("ws-1"), {});
		queryClient.setQueryData(workspaceKeys.detail("ws-1"), {});
		const wrapper = ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		);
		renderHook(() => useBillingRealtime("ws-1"), { wrapper });

		send("workspace:ws-1", "workspace.billing-changed", { workspaceId: "ws-1" });

		const isInvalidated = (key: readonly unknown[]) =>
			queryClient.getQueryState(key)?.isInvalidated;
		expect(isInvalidated(workspaceKeys.all)).toBe(true);
		expect(isInvalidated(workspaceKeys.access("ws-1"))).toBe(false);
		expect(isInvalidated(workspaceKeys.detail("ws-1"))).toBe(false);
	});

	it("refreshes the export list of the workspace in the event", () => {
		const invalidate = render(() => useWorkspaceExportRealtime("user-1"));

		send("user:user-1", "workspace-export.changed", {
			exportId: "export-1",
			workspaceId: "ws-1",
		});

		expect(invalidatedKeys(invalidate)).toEqual([
			workspaceExportKeys.list("ws-1"),
		]);
	});

	it("refreshes every Google Calendar sync status of the user", () => {
		const queryClient = new QueryClient();
		const syncKey = ["databases", "db-1", "google-calendar-sync"];
		const rowsKey = ["databases", "db-1", "rows"];
		queryClient.setQueryData(syncKey, {});
		queryClient.setQueryData(rowsKey, {});
		const wrapper = ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		);
		renderHook(() => useGoogleCalendarSyncRealtime("user-1"), { wrapper });

		send("user:user-1", "calendar-sync.changed", { databaseId: null });

		expect(queryClient.getQueryState(syncKey)?.isInvalidated).toBe(true);
		expect(queryClient.getQueryState(rowsKey)?.isInvalidated).toBe(false);
	});

	it("refreshes owned templates and creator stats after a purchase", () => {
		const invalidate = render(() => useTemplatePurchaseRealtime("user-1"));

		send("user:user-1", "template.purchased", { templateId: "tpl-1" });

		expect(invalidatedKeys(invalidate)).toEqual([
			templateKeys.all,
			creatorKeys.all,
		]);
	});

	it("ignores unrelated user events", () => {
		const invalidate = render(() => {
			useWorkspaceExportRealtime("user-1");
		});

		send("user:user-1", "notification.created");

		expect(invalidate).not.toHaveBeenCalled();
	});
});

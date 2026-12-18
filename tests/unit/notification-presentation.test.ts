import { Crown, Download, UserMinus, UserPlus, XCircle } from "lucide-react";
import { describe, expect, it } from "vitest";

import { getNotificationPresentation } from "@/entities/notification/lib/notification-presentation";
import type { Notification } from "@/entities/notification/model/notification.types";

const ownershipTransferred: Notification = {
	id: "n-1",
	receiverId: "user-b",
	senderType: "USER",
	actorId: "user-a",
	sourceType: "teamspace",
	sourceId: "ts-1",
	workspaceId: "ws-1",
	type: "teamspace.ownership_transferred",
	title: "Bạn là owner mới của Teamspace",
	message: 'Bạn được chuyển quyền owner của Teamspace "Backend".',
	actionUrl: null,
	metadata: { teamspaceId: "ts-1" },
	readAt: null,
	archivedAt: null,
	createdAt: "2026-11-13T00:00:00.000Z",
	updatedAt: "2026-11-13T00:00:00.000Z",
};

describe("getNotificationPresentation", () => {
	it("shows a teamspace ownership transfer as a teamspace notification", () => {
		expect(getNotificationPresentation(ownershipTransferred)).toEqual({
			icon: Crown,
			title: "Bạn là owner mới của Teamspace",
			description: 'Bạn được chuyển quyền owner của Teamspace "Backend".',
			category: "teamspace",
			tone: "teamspace",
		});
	});

	it("shows a revoked limit as a workspace notification in the danger tone", () => {
		expect(
			getNotificationPresentation({
				...ownershipTransferred,
				senderType: "SYSTEM",
				actorId: null,
				sourceType: "workspace",
				type: "workspace.limit_grant_revoked",
				title: "Higher limit revoked",
				message: "Acme is back to 15 teamspaces. Reason: Granted by mistake",
			}),
		).toEqual({
			icon: XCircle,
			title: "Higher limit revoked",
			description: "Acme is back to 15 teamspaces. Reason: Granted by mistake",
			category: "workspace",
			tone: "danger",
		});
	});

	it.each([
		["page.share.added", UserPlus, "success"],
		["page.share.removed", UserMinus, "danger"],
	] as const)("shows %s as a page notification", (type, icon, tone) => {
		expect(
			getNotificationPresentation({
				...ownershipTransferred,
				sourceType: "page",
				type,
				title: "Page sharing changed",
				message: "Roadmap",
			}),
		).toEqual({
			icon,
			title: "Page sharing changed",
			description: "Roadmap",
			category: "page",
			tone,
		});
	});

	it.each([
		["workspace.export_ready", Download, "success"],
		["workspace.export_failed", XCircle, "danger"],
	] as const)("shows %s as a workspace notification", (type, icon, tone) => {
		expect(
			getNotificationPresentation({
				...ownershipTransferred,
				senderType: "SYSTEM",
				actorId: null,
				sourceType: "workspace",
				type,
				title: "Workspace export",
				message: null,
			}),
		).toEqual({
			icon,
			title: "Workspace export",
			description: null,
			category: "workspace",
			tone,
		});
	});
});

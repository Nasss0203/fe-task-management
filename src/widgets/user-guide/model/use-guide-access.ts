import {
	useWorkspaceAccess,
	useWorkspaces,
} from "@/entities/workspace/model/workspace.queries";
import { useUser } from "@/features/auth";
import type { GuideTopic } from "@/features/user-guide";

export function useGuideAccess() {
	const { user } = useUser();
	const { data: workspaces = [], isPending } = useWorkspaces();
	const workspaceId =
		workspaces.find((workspace) => workspace.id === user?.lastActiveWorkspaceId)
			?.id ?? workspaces[0]?.id;
	const access = useWorkspaceAccess(workspaceId ?? "");
	const isMember = access.data?.membership_type === "MEMBER";
	const permissions = access.data?.permissions ?? [];

	return {
		isLoading: isPending || (Boolean(workspaceId) && access.isPending),
		isGuest: access.data?.membership_type === "GUEST",
		canRunTour: (topic: GuideTopic) =>
			isMember &&
			topic.tourId !== undefined &&
			(topic.tourId !== "inviteWorkspace" ||
				permissions.includes("workspace.member.add")),
	};
}

import type { PageViewer } from "@/entities/page/model/page-presence";
import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount } from "@/shared/ui/avatar";

const MAX_VISIBLE = 3;

export function PageViewerAvatars({ viewers }: { viewers: PageViewer[] }) {
	if (!viewers.length) return null;

	const overflow = viewers.slice(MAX_VISIBLE);
	const overflowNames = overflow.map((viewer) => viewer.username).join(", ");

	return (
		<AvatarGroup>
			{viewers.slice(0, MAX_VISIBLE).map(({ id, username }) => (
				<Avatar key={id} size="sm" role="img" title={username} aria-label={username}>
					<AvatarFallback>{Array.from(username)[0]?.toLocaleUpperCase()}</AvatarFallback>
				</Avatar>
			))}
			{overflow.length > 0 && (
				<AvatarGroupCount role="img" title={overflowNames} aria-label={overflowNames} className="size-6 text-xs">
					+{overflow.length}
				</AvatarGroupCount>
			)}
		</AvatarGroup>
	);
}

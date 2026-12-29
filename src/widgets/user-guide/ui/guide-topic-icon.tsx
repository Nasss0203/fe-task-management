import {
	ArrowDownUp,
	Blocks,
	ChartColumn,
	CopyPlus,
	FilePlus2,
	Globe,
	History,
	Inbox,
	KeyRound,
	ListTree,
	Lock,
	type LucideIcon,
	MessageSquare,
	Share2,
	Sparkles,
	SquareKanban,
	Star,
	Store,
	Table2,
	Trash2,
	UserPlus,
	Users,
} from "lucide-react";

import type { GuideTopicId } from "@/features/user-guide";
import { cn } from "@/shared/lib/utils";

const TOPIC_ICONS: Record<GuideTopicId, LucideIcon> = {
	createPage: FilePlus2,
	createDatabase: Table2,
	changePassword: KeyRound,
	inviteWorkspace: UserPlus,
	teamspace: Users,
	sharePage: Share2,
	comment: MessageSquare,
	inbox: Inbox,
	activity: History,
	databaseViews: SquareKanban,
	subtasks: ListTree,
	importExport: ArrowDownUp,
	template: Blocks,
	favorites: Star,
	trash: Trash2,
	lockPage: Lock,
	publishSite: Globe,
	askAi: Sparkles,
	createTemplate: CopyPlus,
	publishTemplate: Store,
	creatorProfile: ChartColumn,
};

interface GuideTopicIconProps {
	topicId: GuideTopicId;
	size?: "md" | "lg";
}

export function GuideTopicIcon({ topicId, size = "md" }: GuideTopicIconProps) {
	const Icon = TOPIC_ICONS[topicId];

	return (
		<span
			aria-hidden='true'
			className={cn(
				"flex shrink-0 items-center justify-center bg-accent-soft text-brand-indigo",
				size === "lg" ? "size-12 rounded-xl" : "size-9 rounded-lg",
			)}
		>
			<Icon className={size === "lg" ? "size-6" : "size-[18px]"} />
		</span>
	);
}

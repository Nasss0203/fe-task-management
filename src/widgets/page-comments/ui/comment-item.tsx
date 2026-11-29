"use client";

import { Check, MoreHorizontal, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { splitMentions } from "@/entities/comment/lib/mention-text";
import type { Comment } from "@/entities/comment/model/comment.types";
import {
	DatabaseMentionChip,
	PageMentionChip,
} from "@/entities/page-block/ui/page-mention-chip";
import { useFormatRelativeTime } from "@/shared/lib/format-relative-time";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";

import { CommentComposer } from "./comment-composer";

interface CommentItemProps {
	comment: Comment;
	isOwn: boolean;
	onEdit: (body: string) => Promise<unknown>;
	onDelete: () => void;
	/** Có thì hiện nút Reply cạnh thời gian khi hover (chỉ comment gốc). */
	onReply?: () => void;
	/** Page để gợi ý mention khi sửa comment. */
	mentionPageId?: string;
	/** Có thì hiện nút Resolve / Reopen (chỉ comment gốc). */
	onToggleResolved?: () => void;
}

export function CommentItem({
	comment,
	isOwn,
	onEdit,
	onDelete,
	onReply,
	onToggleResolved,
	mentionPageId,
}: CommentItemProps) {
	const t = useTranslations("comments");
	const formatRelativeTime = useFormatRelativeTime();
	const [editing, setEditing] = useState(false);

	const name = comment.author?.username ?? t("deletedUser");

	return (
		<div className='group/comment flex gap-2.5'>
			<Avatar className='mt-0.5 size-6 shrink-0'>
				<AvatarFallback className='bg-ring text-[10px] font-semibold text-white'>
					{name.charAt(0).toUpperCase()}
				</AvatarFallback>
			</Avatar>

			<div className='min-w-0 flex-1'>
				<div className='flex items-center gap-2'>
					<span className='truncate text-[13px] font-medium'>{name}</span>

					<span className='shrink-0 text-xs text-faint'>
						{formatRelativeTime(comment.created_at)}
						{comment.edited_at && t("editedSuffix")}
					</span>

					{onReply && !editing && (
						<button
							type='button'
							onClick={onReply}
							className='rounded px-1 text-xs font-medium text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover/comment:opacity-100 [@media(hover:none)]:opacity-100'
						>
							{t("reply")}
						</button>
					)}

					{onToggleResolved && !editing && (
						<button
							type='button'
							onClick={onToggleResolved}
							aria-label={comment.resolved_at ? t("reopenThread") : t("resolveThread")}
							title={comment.resolved_at ? t("reopen") : t("resolve")}
							className='flex size-5 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover/comment:opacity-100 [@media(hover:none)]:opacity-100'
						>
							{comment.resolved_at ? (
								<RotateCcw className='size-3.5' />
							) : (
								<Check className='size-3.5' />
							)}
						</button>
					)}

					{isOwn && !editing && (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									type='button'
									variant='ghost'
									size='icon'
									aria-label={t("actions")}
									className='size-5 opacity-0 transition-opacity group-hover/comment:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100'
								>
									<MoreHorizontal className='size-3.5' />
								</Button>
							</DropdownMenuTrigger>

							<DropdownMenuContent align='start' className='w-36'>
								<DropdownMenuItem onSelect={() => setEditing(true)}>
									<Pencil className='size-3.5' />
									{t("edit")}
								</DropdownMenuItem>

								<DropdownMenuItem
									variant='destructive'
									onSelect={onDelete}
								>
									<Trash2 className='size-3.5' />
									{t("delete")}
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					)}
				</div>

				{editing ? (
					<CommentComposer
						className='mt-1.5'
						autoFocus
						initialValue={comment.body}
						mentionPageId={mentionPageId}
						placeholder={t("editPlaceholder")}
						submitLabel={t("save")}
						onCancel={() => setEditing(false)}
						onSubmit={async (body) => {
							await onEdit(body);
							setEditing(false);
						}}
					/>
				) : (
					<p className='whitespace-pre-wrap break-words text-[13.5px] leading-5 text-secondary-foreground'>
						{splitMentions(comment.body).map((part, index) => {
							if (part.type === "page") {
								return <PageMentionChip key={index} pageId={part.pageId} />;
							}

							if (part.type === "database") {
								return (
									<DatabaseMentionChip key={index} databaseId={part.databaseId} />
								);
							}

							return part.type === "mention" ? (
								<span
									key={index}
									className='rounded-sm bg-accent-soft px-0.5 font-medium text-ring'
								>
									@{part.name}
								</span>
							) : (
								part.text
							);
						})}
					</p>
				)}
			</div>
		</div>
	);
}

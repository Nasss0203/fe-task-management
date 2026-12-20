"use client";

import { useState } from "react";
import {
	Clock3,
	FileText,
	ListChecks,
	Loader2,
	MessageSquare,
	Plus,
} from "lucide-react";
import { useTranslations } from "next-intl";

import type {
	AiConversation,
	AiGeneration,
} from "@/entities/ai-assistant/model/ai-assistant.types";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";

import type { AiDraftStatus } from "./AiDraftStatusBadge";

interface AiChatHistoryProps {
	conversations: AiConversation[];
	generations: AiGeneration[];
	selectedConversationId: string | null;
	loading: boolean;
	error: boolean;
	conversationsDenied?: boolean;
	onRetryConversations?: () => void;
	hasMoreConversations: boolean;
	hasMoreGenerations: boolean;
	loadingMoreConversations: boolean;
	loadingMoreGenerations: boolean;
	disabled: boolean;
	onSelectConversation: (id: string) => void;
	onNewChat: () => void;
	onLoadConversations: () => void;
	onLoadGenerations: () => void;
	onOpenGeneration: (generationId: string) => void;
}

const DRAFT_STATUS_KEY: Record<AiGeneration["status"], AiDraftStatus> = {
	PROCESSING: "processing",
	COMPLETED: "review",
	APPLIED: "applied",
	DISCARDED: "discarded",
	FAILED: "failed",
};

const DRAFT_STATUS_STYLE: Record<AiGeneration["status"], string> = {
	PROCESSING: "bg-[#eeeffc] text-[#5e6ad2] dark:bg-indigo-500/15 dark:text-indigo-300",
	COMPLETED: "bg-[#eeeffc] text-[#5e6ad2] dark:bg-indigo-500/15 dark:text-indigo-300",
	APPLIED: "bg-[#e9f6ec] text-[#2f9e44] dark:bg-emerald-500/15 dark:text-emerald-300",
	DISCARDED: "bg-muted text-muted-foreground",
	FAILED: "bg-[#fdecec] text-[#e5484d] dark:bg-red-500/15 dark:text-red-300",
};

const rowClassName =
	"flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left text-[12.5px] text-foreground transition-colors hover:bg-accent/60 disabled:pointer-events-none disabled:opacity-50";

/** A compact History button; the list opens in a popover instead of taking a row. */
export function AiChatHistory({
	conversations: cachedConversations, generations, selectedConversationId, loading, error, conversationsDenied = false, onRetryConversations,
	hasMoreConversations, hasMoreGenerations, loadingMoreConversations,
	loadingMoreGenerations, disabled, onSelectConversation, onNewChat,
	onLoadConversations, onLoadGenerations, onOpenGeneration,
}: AiChatHistoryProps) {
	const t = useTranslations("aiChat");
	const [open, setOpen] = useState(false);
	const conversations = conversationsDenied ? [] : cachedConversations;
	const drafts = generations.filter((generation) =>
		generation.capability === "GENERATE_PAGE_COMPOSITION" ||
		generation.capability === "GENERATE_PAGE_MODIFICATION_PLAN"
	);
	// Picking an item navigates away from the list; loading more keeps it open.
	const pick = (action: () => void) => () => {
		action();
		setOpen(false);
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button type="button" variant="ghost" size="sm"
					className="h-7 gap-1.5 rounded-[6px] px-2 text-[13px] font-normal text-muted-foreground hover:bg-accent/50 hover:text-foreground">
					<Clock3 className="size-3.5" aria-hidden="true" />
					{t("history.trigger")}
					{conversations.length > 0 && (
						<span className="rounded-full bg-muted px-1.5 text-[10px] font-medium">
							{conversations.length}
						</span>
					)}
				</Button>
			</PopoverTrigger>

			<PopoverContent align="end" className="w-80 rounded-[10px] border-border p-0">
				<div className="flex items-center justify-between border-b border-border/60 px-3.5 py-2">
					<p className="text-xs font-medium text-foreground">{t("history.title")}</p>
					<Button type="button" variant="ghost" size="xs" disabled={disabled}
						onClick={pick(onNewChat)}
						className="text-muted-foreground hover:text-foreground">
						<Plus /> {t("history.newChat")}
					</Button>
				</div>

				<div className="max-h-96 space-y-0.5 overflow-y-auto p-2">
					{loading && (
						<p className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground">
							<Loader2 className="size-3.5 animate-spin" /> {t("history.loading")}
						</p>
					)}
					{error && <p role="alert" className="px-2 py-1.5 text-xs text-destructive">{t("history.loadFailed")}</p>}
					{!loading && !error && conversations.length === 0 && (
						<p className="px-2 py-1.5 text-xs text-muted-foreground">{t("history.empty")}</p>
					)}

					{conversations.map((conversation) => {
						const selected = selectedConversationId === conversation.id;
						const ConversationIcon =
							conversation.scope === "PAGE" ? FileText : MessageSquare;

						return (
							<button
								key={conversation.id}
								type="button"
								disabled={disabled}
								aria-current={selected ? "true" : undefined}
								onClick={pick(() => onSelectConversation(conversation.id))}
								className={cn(rowClassName, selected && "bg-muted font-medium")}
								title={conversation.title ?? t("history.untitled")}
							>
								<ConversationIcon className="size-3.5 shrink-0 text-muted-foreground" />
								<span className="min-w-0 flex-1 truncate">{conversation.title || t("history.untitled")}</span>
								{conversation.status === "ARCHIVED" && (
									<span className="shrink-0 text-[10px] text-muted-foreground">{t("history.archived")}</span>
								)}
								<span className="shrink-0 rounded-[10px] bg-muted px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground">
									{conversation.scope === "PAGE" ? t("history.page") : t("history.chat")}
								</span>
							</button>
						);
					})}

					{(conversationsDenied || error) && onRetryConversations && (
						<button type="button" disabled={loadingMoreConversations} onClick={onRetryConversations}
							className={cn(rowClassName, "justify-center text-muted-foreground")}>{t("history.retry")}</button>
					)}
					{!conversationsDenied && hasMoreConversations && (
						<button type="button"
							disabled={disabled || loadingMoreConversations}
							onClick={onLoadConversations}
							className={cn(rowClassName, "text-xs text-muted-foreground")}>
							{loadingMoreConversations ? t("history.loadingMore") : t("history.loadMoreConversations")}
						</button>
					)}

					{selectedConversationId && drafts.length > 0 && (
						<div className="mt-1.5 border-t border-border/60 pt-1.5">
							<p className="px-2 pb-1 text-[11px] font-medium text-muted-foreground">{t("history.drafts")}</p>
							{drafts.map((generation) => {
								const isPageDraft = generation.capability === "GENERATE_PAGE_COMPOSITION";
								const Icon = isPageDraft ? FileText : ListChecks;

								return (
									<button key={generation.id} type="button"
										disabled={disabled || generation.status === "PROCESSING" || generation.status === "FAILED"}
										onClick={pick(() => onOpenGeneration(generation.id))}
										className={rowClassName}>
										<Icon className="size-3.5 shrink-0 text-muted-foreground" />
										<span className="min-w-0 flex-1 truncate">
											{isPageDraft ? t("history.pageDraft") : t("history.pageModification")}
										</span>
										<span className={cn(
											"shrink-0 rounded-[10px] px-2 py-0.5 text-[11px] font-medium leading-[17px]",
											DRAFT_STATUS_STYLE[generation.status],
										)}>
											{t(`status.${DRAFT_STATUS_KEY[generation.status]}`)}
										</span>
									</button>
								);
							})}
							{hasMoreGenerations && (
								<button type="button"
									disabled={disabled || loadingMoreGenerations}
									onClick={onLoadGenerations}
									className={cn(rowClassName, "text-xs text-muted-foreground")}>
									{loadingMoreGenerations ? t("history.loadingMore") : t("history.loadMoreDrafts")}
								</button>
							)}
						</div>
					)}
				</div>
			</PopoverContent>
		</Popover>
	);
}

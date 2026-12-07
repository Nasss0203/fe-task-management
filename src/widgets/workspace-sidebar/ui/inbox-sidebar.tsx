"use client";

import {
	AlertCircle,
	Check,
	CheckCheck,
	Inbox,
	ListFilter,
	Loader2,
	type LucideIcon,
	X,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
	useEffect,
	useMemo,
	useRef,
	useState,
	type MouseEvent,
	type ReactNode,
} from "react";

import { notificationKeys } from "@/entities/notification/model/notification.keys";
import {
	useMarkAllNotificationsRead,
	useMarkNotificationRead,
} from "@/entities/notification/model/notification.mutations";
import { useNotifications } from "@/entities/notification/model/notification.queries";
import type {
	Notification,
	NotificationFilters,
	NotificationSourceType,
} from "@/entities/notification/model/notification.types";

import { groupNotificationsByDate } from "@/entities/notification/lib/notification-date";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { Skeleton } from "@/shared/ui/skeleton";
import { NotificationFeedItem } from "./notifications/notification-feed-item";

type InboxTab = "all" | "unread";

const TABS: { value: InboxTab; label: InboxTab }[] = [
	{ value: "all", label: "all" },
	{ value: "unread", label: "unread" },
];

type InboxCategory = Extract<
	NotificationSourceType,
	"page" | "workspace" | "teamspace" | "comment" | "system"
>;

const CATEGORY_OPTIONS: { value: InboxCategory; label: InboxCategory }[] = [
	{ value: "page", label: "page" },
	{ value: "workspace", label: "workspace" },
	{ value: "teamspace", label: "teamspace" },
	{ value: "comment", label: "comment" },
	{ value: "system", label: "system" },
];

const formatUnreadCount = (count: number) => (count > 99 ? "99+" : String(count));

interface InboxSidebarProps {
	/** Polled by AppSidebar; passed down so the count is fetched by one observer only. */
	unreadCount: number;
	workspaceId?: string;
	onClose?: () => void;
	onNavigate?: () => void;
}

export function InboxSidebar({
	unreadCount,
	workspaceId,
	onClose,
	onNavigate,
}: InboxSidebarProps) {
	const t = useTranslations("inbox");

	const [tab, setTab] = useState<InboxTab>("all");

	const [category, setCategory] = useState<InboxCategory | null>(null);

	const queryClient = useQueryClient();

	const markReadMutation = useMarkNotificationRead();

	const markAllReadMutation = useMarkAllNotificationsRead(workspaceId);

	const previousUnreadCount = useRef(unreadCount);

	useEffect(() => {
		// Polling found new notifications: refresh the open list as well.
		if (unreadCount > previousUnreadCount.current) {
			void queryClient.invalidateQueries({
				queryKey: notificationKeys.lists(),
			});
		}

		previousUnreadCount.current = unreadCount;
	}, [unreadCount, queryClient]);

	const notificationFilters = useMemo<NotificationFilters>(
		() => ({
			...(tab === "unread" && { unreadOnly: true }),
			...(category && { sourceType: category }),
			...(workspaceId && { workspaceId }),
		}),
		[tab, category, workspaceId],
	);

	const {
		data,
		isLoading,
		isError,
		refetch,
		hasNextPage,
		fetchNextPage,
		isFetchingNextPage,
	} = useNotifications(notificationFilters);

	const notifications = useMemo(() => data?.pages.flat() ?? [], [data]);

	const groupedNotifications = useMemo(
		() => groupNotificationsByDate(notifications),
		[notifications],
	);

	const categoryOption = CATEGORY_OPTIONS.find(
		(option) => option.value === category,
	);

	const categoryLabel = categoryOption
		? t(`categories.${categoryOption.label}`)
		: undefined;

	const handleRead = (notification: Notification) => {
		if (notification.readAt) {
			return;
		}

		markReadMutation.mutate(notification.id);
	};

	const handleListClick = (event: MouseEvent<HTMLDivElement>) => {
		if ((event.target as Element).closest("a[href]")) {
			onNavigate?.();
		}
	};

	return (
		<div className='flex min-h-0 flex-1 flex-col bg-background'>
			{/* Header */}
			<div className='flex h-11 shrink-0 items-center gap-1.5 pl-4 pr-3'>
				<h2 className='min-w-0 flex-1 truncate text-[13.5px] font-semibold text-foreground'>
					{t("title")}
				</h2>

				<div className='flex items-center gap-1'>
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button
								variant='ghost'
								size='icon-sm'
								className={cn(
									"text-muted-foreground data-[state=open]:bg-accent",
									category && "bg-accent text-foreground",
								)}
								aria-label={t("filter")}
								title={t("filter")}
							>
								<ListFilter className='size-3.5' />
							</Button>
						</DropdownMenuTrigger>

						<DropdownMenuContent align='end' className='w-50'>
							<DropdownMenuLabel>{t("showFrom")}</DropdownMenuLabel>

							<DropdownMenuSeparator />

							<DropdownMenuItem onSelect={() => setCategory(null)}>
								<span>{t("everything")}</span>
								{category === null && <Check className='ml-auto size-[15px]' />}
							</DropdownMenuItem>

							{CATEGORY_OPTIONS.map((option) => (
								<DropdownMenuItem
									key={option.value}
									onSelect={() => setCategory(option.value)}
								>
									<span>{t(`categories.${option.label}`)}</span>

									{category === option.value && (
										<Check className='ml-auto size-[15px]' />
									)}
								</DropdownMenuItem>
							))}
						</DropdownMenuContent>
					</DropdownMenu>

					<Button
						variant='ghost'
						size='icon-sm'
						className='text-muted-foreground'
						disabled={unreadCount === 0 || markAllReadMutation.isPending}
						onClick={() => markAllReadMutation.mutate()}
						aria-label={t("markAllRead")}
						title={t("markAllRead")}
					>
						<CheckCheck className='size-3.5' />
					</Button>

					{onClose && (
						<Button
							variant='ghost'
							size='icon-sm'
							className='text-muted-foreground'
							onClick={onClose}
							aria-label={t("close")}
							title={t("close")}
						>
							<X className='size-3.5' />
						</Button>
					)}
				</div>
			</div>

			<div className='flex shrink-0 items-center gap-4 border-b px-4'>
				<div role='tablist' aria-label={t("notifications")} className='flex gap-4'>
					{TABS.map((option) => {
						const selected = tab === option.value;
						return (
							<button
								key={option.value}
								type='button'
								role='tab'
								aria-selected={selected}
								onClick={() => setTab(option.value)}
								className={cn(
									"-mb-px flex items-center gap-1.5 border-b-2 py-2 text-[13px] leading-[19px] outline-none transition-colors focus-visible:text-foreground",
									selected
										? "border-foreground font-medium text-foreground"
										: "border-transparent text-muted-foreground hover:text-foreground",
								)}
							>
								{t(`tabs.${option.label}`)}
								{option.value === "unread" && unreadCount > 0 && (
									<span className='rounded-full bg-brand-indigo/15 px-1.5 text-[11px] font-medium leading-4 text-brand-indigo'>
										{formatUnreadCount(unreadCount)}
									</span>
								)}
							</button>
						);
					})}
				</div>

				{categoryLabel && (
					<span className='ml-auto flex h-[22px] items-center gap-1 rounded-full bg-accent pl-2 pr-1 text-[12px] text-foreground'>
						{categoryLabel}
						<button
							type='button'
							onClick={() => setCategory(null)}
							aria-label={t("clearFilter", { label: categoryLabel })}
							className='rounded-full p-0.5 text-muted-foreground hover:text-foreground'
						>
							<X className='size-3' />
						</button>
					</span>
				)}
			</div>

			{/* Content */}
			<div
				role='tabpanel'
				className='min-h-0 flex-1 overflow-y-auto'
				onClick={handleListClick}
			>
				{isLoading ? (
					<NotificationListSkeleton />
				) : isError ? (
					<InboxState
						icon={AlertCircle}
						title={t("loadError")}
						action={
							<Button
								variant='outline'
								className='h-[30px] bg-background text-[12.5px]'
								onClick={() => refetch()}
							>
								{t("tryAgain")}
							</Button>
						}
					/>
				) : notifications.length === 0 ? (
					tab === "unread" ? (
						<InboxState
							icon={CheckCheck}
							title={t("caughtUp")}
							description={t("noUnread")}
						/>
					) : (
						<InboxState
							icon={Inbox}
							title={t("empty")}
							description={t("emptyDescription")}
						/>
					)
				) : (
					<>
						{groupedNotifications.map((group) => (
							<section key={group.label} aria-label={t(`groups.${group.label}`)}>
								<h3 className='sticky top-0 z-10 bg-background/95 px-4 pb-1 pt-3 text-xs font-medium text-muted-foreground backdrop-blur-sm'>
									{t(`groups.${group.label}`)}
								</h3>

								<div className='px-1.5 pb-1'>
									{group.notifications.map((notification) => (
										<NotificationFeedItem
											key={notification.id}
											notification={notification}
											isPending={
												markReadMutation.isPending &&
												markReadMutation.variables ===
													notification.id
											}
											onRead={handleRead}
										/>
									))}
								</div>
							</section>
						))}

						{hasNextPage && (
							<LoadMoreTrigger
								isFetching={isFetchingNextPage}
								onLoadMore={() => void fetchNextPage()}
							/>
						)}
					</>
				)}
			</div>
		</div>
	);
}

interface LoadMoreTriggerProps {
	isFetching: boolean;
	onLoadMore: () => void;
}

function LoadMoreTrigger({ isFetching, onLoadMore }: LoadMoreTriggerProps) {
	const t = useTranslations("inbox");

	const sentinelRef = useRef<HTMLDivElement>(null);
	const canObserve = typeof IntersectionObserver !== "undefined";

	useEffect(() => {
		const sentinel = sentinelRef.current;
		if (!canObserve || !sentinel || isFetching) return;

		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
			},
			{ rootMargin: "120px" },
		);
		observer.observe(sentinel);

		return () => observer.disconnect();
	}, [canObserve, isFetching, onLoadMore]);

	return (
		<div ref={sentinelRef} className='flex justify-center px-1.5 py-3'>
			{isFetching ? (
				<span className='flex items-center gap-1.5 text-[12.5px] text-muted-foreground'>
					<Loader2 className='size-3.5 animate-spin' />
					{t("loading")}
				</span>
			) : (
				!canObserve && (
					<Button
						variant='ghost'
						size='sm'
						className='px-2.5 text-[12.5px] font-normal text-muted-foreground'
						onClick={onLoadMore}
					>
						{t("loadMore")}
					</Button>
				)
			)}
		</div>
	);
}

function NotificationListSkeleton() {
	const t = useTranslations("inbox");

	return (
		<div aria-busy='true' className='px-1.5 pt-2'>
			<span className='sr-only'>{t("loadingNotifications")}</span>

			{Array.from({ length: 5 }, (_, index) => (
				<div key={index} className='flex items-start gap-2.5 px-2.5 py-3'>
					<Skeleton className='size-[26px] rounded-full' />

					<div className='flex-1 space-y-1.5'>
						<Skeleton className='h-3.5 w-3/5' />
						<Skeleton className='h-3 w-4/5' />
					</div>
				</div>
			))}
		</div>
	);
}

interface InboxStateProps {
	icon: LucideIcon;
	title: string;
	description?: string;
	action?: ReactNode;
}

function InboxState({ icon: Icon, title, description, action }: InboxStateProps) {
	return (
		<div className='flex flex-col items-center gap-2 px-6 py-10 text-center'>
			<div className='flex size-10 items-center justify-center rounded-full bg-sidebar-accent text-muted-foreground'>
				<Icon className='size-[18px]' />
			</div>

			<p className='text-[13.5px] font-medium'>{title}</p>

			{description && (
				<p className='text-[12.5px] text-muted-foreground'>
					{description}
				</p>
			)}

			{action}
		</div>
	);
}

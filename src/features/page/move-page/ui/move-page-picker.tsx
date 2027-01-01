"use client";

import {
	Check,
	FileText,
	LockKeyhole,
	Search,
	UsersRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ComponentType, type ReactNode, useMemo, useState } from "react";
import { toast } from "sonner";

import { useMovePage } from "@/entities/page/model/page.mutations";
import type { Page } from "@/entities/page/model/page.types";

import { collectDescendantIds } from "@/features/page/move-page/lib/collect-descendant-ids";

import { Input } from "@/shared/ui/input";

export interface TeamspaceOption {
	id: string;
	name: string;
}

export interface MoveTargetItemProps {
	disabled: boolean;
	onSelect: () => void;
	children: ReactNode;
}

interface MovePagePickerProps {
	page: Page;
	pages: Page[];
	teamspaces: TeamspaceOption[];
	item: ComponentType<MoveTargetItemProps>;
	onMoved?: () => void;
}

export function MovePagePicker({
	page,
	pages,
	teamspaces,
	item: Item,
	onMoved,
}: MovePagePickerProps) {
	const t = useTranslations("pageActions");
	const tCommon = useTranslations("common");
	const [search, setSearch] = useState("");

	const movePage = useMovePage();

	const filteredPages = useMemo(() => {
		const keyword = search.trim().toLowerCase();
		const descendantIds = collectDescendantIds(pages, page.id);

		return pages.filter((target) => {
			if (
				target.id === page.id ||
				descendantIds.has(target.id) ||
				target.deletedAt !== null
			) {
				return false;
			}

			return (
				!keyword ||
				(target.title || "Untitled").toLowerCase().includes(keyword)
			);
		});
	}, [page.id, pages, search]);

	const runMove = async (input: {
		parent_page_id: string | null;
		teamspace_id: string | null;
	}) => {
		try {
			await movePage.mutateAsync({
				pageId: page.id,
				workspaceId: page.workspace_id,
				input,
			});

			onMoved?.();
		} catch {
			toast.error(t("moveFailed"));
		}
	};

	const handleMoveToPrivate = async () => {
		await runMove({
			parent_page_id: null,
			teamspace_id: null,
		});
	};

	const handleMoveToTeamspace = async (teamspaceId: string) => {
		await runMove({
			parent_page_id: null,
			teamspace_id: teamspaceId,
		});
	};

	const handleMoveToPage = async (parentPageId: string) => {
		await runMove({
			parent_page_id: parentPageId,
			teamspace_id: null,
		});
	};

	const isPrivateRoot =
		page.parent_page_id === null && page.teamspace_id === null;

	return (
		<>
			<div className='shrink-0 border-b p-3'>
				<div className='relative'>
					<Search className='absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />

					<Input
						value={search}
						onChange={(event) => {
							setSearch(event.target.value);
						}}
						onKeyDown={(event) => {
							event.stopPropagation();
						}}
						onPointerDown={(event) => {
							event.stopPropagation();
						}}
						placeholder={t("movePlaceholder")}
						aria-label={t("searchDestinations")}
						className='pl-8'
						autoFocus
					/>
				</div>
			</div>

			<div className='min-h-0 flex-1 overflow-y-auto px-2 pb-2'>
				<div className='px-2 pb-1 pt-3 text-xs leading-[18px] font-medium text-muted-foreground'>
					{t("suggested")}
				</div>

				<Item
					disabled={movePage.isPending || isPrivateRoot}
					onSelect={() => void handleMoveToPrivate()}
				>
					<LockKeyhole className='size-4' />
					<span className='truncate'>{t("privatePages")}</span>
					{isPrivateRoot ? <Check className='ml-auto size-4' /> : null}
				</Item>

				{filteredPages.map((target) => {
					const isCurrentParent = target.id === page.parent_page_id;

					return (
						<Item
							key={target.id}
							disabled={movePage.isPending || isCurrentParent}
							onSelect={() => void handleMoveToPage(target.id)}
						>
							{target.icon ? (
								<span className='flex size-4 items-center justify-center text-sm'>
									{target.icon}
								</span>
							) : (
								<FileText className='size-4' />
							)}
							<span className='truncate'>
								{target.title || tCommon("untitled")}
							</span>
							{isCurrentParent ? (
								<Check className='ml-auto size-4' />
							) : null}
						</Item>
					);
				})}

				{filteredPages.length === 0 ? (
					<p className='px-2 py-3 text-sm text-muted-foreground'>
						{t("noPages")}
					</p>
				) : null}

				<div className='mt-2 px-2 pb-1 pt-3 text-xs leading-[18px] font-medium text-muted-foreground'>
					{t("teamspaces")}
				</div>

				{teamspaces.map((teamspace) => {
					const isCurrentTeamspaceRoot =
						page.parent_page_id === null &&
						page.teamspace_id === teamspace.id;

					return (
						<Item
							key={teamspace.id}
							disabled={
								movePage.isPending || isCurrentTeamspaceRoot
							}
							onSelect={() => void handleMoveToTeamspace(teamspace.id)}
						>
							<UsersRound className='size-4' />
							<span className='truncate'>{teamspace.name}</span>
							{isCurrentTeamspaceRoot ? (
								<Check className='ml-auto size-4' />
							) : null}
						</Item>
					);
				})}
			</div>
		</>
	);
}

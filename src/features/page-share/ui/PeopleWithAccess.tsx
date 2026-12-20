"use client";

import { useTranslations } from "next-intl";
import {
	AccessLevelMenu,
	type AccessLevel,
} from "@/entities/access/ui/AccessLevelMenu";

import type {
	PageShareAccessLevel,
	PageShareMember,
} from "@/entities/page-share/model/page-share.types";

import { useUser } from "@/features/auth/model/use-user";

import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";

const menuLevel: Record<PageShareAccessLevel, AccessLevel> = {
	VIEWER: "view",
	COMMENTER: "comment",
	EDITOR: "edit",
	FULL_ACCESS: "full",
};

const apiLevel: Record<AccessLevel, PageShareAccessLevel> = {
	view: "VIEWER",
	comment: "COMMENTER",
	edit: "EDITOR",
	full: "FULL_ACCESS",
};

const getUserName = (user: PageShareMember["user"]) =>
	user.displayName?.trim() || user.username?.trim() || user.email;

interface PeopleWithAccessProps {
	shares: PageShareMember[];

	effectiveAccessLevel: PageShareAccessLevel | null;

	canManage: boolean;

	isPending: boolean;
	isError: boolean;

	isUpdating: boolean;
	isUpdateError: boolean;

	onChangeAccess: (
		shareId: string,
		accessLevel: PageShareAccessLevel,
	) => void;

	onRemove: (shareId: string) => void;
}

export function PeopleWithAccess({
	shares,
	effectiveAccessLevel,
	canManage,
	isPending,
	isError,
	isUpdating,
	isUpdateError,
	onChangeAccess,
	onRemove,
}: PeopleWithAccessProps) {
	const t = useTranslations("share");
	const { user: currentUser } = useUser();

	/**
	 * Current user được render riêng bằng
	 * effective access nên loại khỏi direct shares.
	 */
	const directShares = currentUser
		? shares.filter((share) => share.userId !== currentUser.id)
		: shares;

	const currentUserName =
		currentUser?.username?.trim() || currentUser?.email || t("you");

	return (
		<section className='space-y-1.5'>
			<h2 className='text-xs font-medium text-muted-foreground'>
				{t("people")}
			</h2>

			{/* Current user */}
			{currentUser && (
				<div className='flex min-h-11 items-center justify-between gap-2.5 rounded-lg'>
					<div className='flex min-w-0 items-center gap-2.5'>
						<Avatar className='size-7 shrink-0'>
							<AvatarImage
								src={currentUser.avatarUrl ?? undefined}
								alt={currentUserName}
							/>

							<AvatarFallback className='bg-primary text-[11px] font-semibold text-primary-foreground'>
								{currentUserName.charAt(0).toUpperCase()}
							</AvatarFallback>
						</Avatar>

						<div className='min-w-0 leading-[18px]'>
							<p className='truncate text-[13px] font-medium text-foreground'>
								{currentUserName}{" "}
								<span className='text-muted-foreground'>{t("youSuffix")}</span>
							</p>

							<p className='truncate text-xs text-muted-foreground'>
								{currentUser.email}
							</p>
						</div>
					</div>

					<AccessLevelMenu
						currentLevel={
							menuLevel[effectiveAccessLevel ?? "VIEWER"]
						}
						inheritedFrom='Effective access to this page'
						overrideWarning='Your effective access cannot be changed from this page sharing menu.'
						readOnly
					/>
				</div>
			)}

			{/* Direct shares */}
			{isPending ? (
				<p className='py-2 text-xs text-muted-foreground'>
					{t("loadingPeople")}
				</p>
			) : isError ? (
				<p className='py-2 text-xs text-red-400'>
					{t("loadPeopleFailed")}
				</p>
			) : directShares.length === 0 ? (
				!currentUser && (
					<p className='py-2 text-xs text-muted-foreground'>
						{t("noPeople")}
					</p>
				)
			) : (
				<div>
					{directShares.map((share) => {
						const name = getUserName(share.user);

						return (
							<div
								key={share.id}
								className='flex min-h-11 items-center justify-between gap-2.5 rounded-lg'
							>
								<div className='flex min-w-0 items-center gap-2.5'>
									<Avatar className='size-7 shrink-0'>
										<AvatarImage
											src={
												share.user.avatarUrl ??
												undefined
											}
											alt={name}
										/>

										<AvatarFallback className='bg-primary text-[11px] font-semibold text-primary-foreground'>
											{name.charAt(0).toUpperCase() ||
												"?"}
										</AvatarFallback>
									</Avatar>

									<div className='min-w-0 leading-[18px]'>
										<p className='truncate text-[13px] font-medium text-foreground'>
											{name}
										</p>

										<p className='truncate text-xs text-muted-foreground'>
											{share.user.email}
										</p>
									</div>
								</div>

								{canManage ? (
									<AccessLevelMenu
										currentLevel={
											menuLevel[share.accessLevel]
										}
										allowedLevels={[
											"view",
											"comment",
											"edit",
											"full",
										]}
										disabled={isUpdating}
										onChange={(level) => {
											onChangeAccess(
												share.id,
												apiLevel[level],
											);
										}}
										onRemove={() => onRemove(share.id)}
									/>
								) : (
									<span className='shrink-0 px-2 text-[12.5px] text-muted-foreground'>
										{t(`levels.${share.accessLevel}`)}
									</span>
								)}
							</div>
						);
					})}
				</div>
			)}

			{isUpdateError && (
				<p role='alert' className='text-xs text-red-400'>
					{t("updateFailed")}
				</p>
			)}
		</section>
	);
}

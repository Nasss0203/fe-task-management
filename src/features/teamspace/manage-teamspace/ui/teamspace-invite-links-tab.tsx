"use client";

import { Copy, Link2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import {
	useCreateTeamspaceInviteLink,
	useRevokeTeamspaceInviteLink,
} from "@/entities/teamspace/model/teamspace.mutations";
import { useTeamspaceInviteLinks } from "@/entities/teamspace/model/teamspace.queries";
import type {
	CreatedTeamspaceInviteLink,
	Teamspace,
	TeamspaceInviteLink,
	TeamspaceInviteLinkStatus,
} from "@/entities/teamspace/model/teamspace.types";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/shared/ui/select";
import { Skeleton } from "@/shared/ui/skeleton";

import { ConfirmActionDialog } from "./confirm-action-dialog";

const DAY_MS = 24 * 60 * 60 * 1000;

// The server caps links at 30 days from its own clock; leave room for clock skew.
const EXPIRY_SKEW_MARGIN_MS = 5 * 60 * 1000;

const EXPIRY_OPTIONS = ["1", "7", "14", "30"];

const MAX_USES_OPTIONS = ["unlimited", "1", "5", "10", "25", "100"];

const STATUS_CLASS_NAMES: Record<TeamspaceInviteLinkStatus, string> = {
	ACTIVE:
		"bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
	EXPIRED: "bg-muted text-muted-foreground",
	EXHAUSTED: "bg-muted text-muted-foreground",
	REVOKED: "bg-muted text-muted-foreground",
};

function getShareUrl(link: CreatedTeamspaceInviteLink) {
	return link.url ?? new URL(link.relativePath, window.location.origin).toString();
}

interface TeamspaceInviteLinksTabProps {
	teamspace: Teamspace;
	canManage: boolean;
}

export function TeamspaceInviteLinksTab({
	teamspace,
	canManage,
}: TeamspaceInviteLinksTabProps) {
	const t = useTranslations("teamspace.links");
	const locale = useLocale();
	const formatDate = (value: string) =>
		new Date(value).toLocaleDateString(locale === "vi" ? "vi-VN" : undefined, {
			dateStyle: "medium",
		});
	const linksQuery = useTeamspaceInviteLinks(teamspace.id, canManage);

	const createMutation = useCreateTeamspaceInviteLink(teamspace.id);

	const revokeMutation = useRevokeTeamspaceInviteLink(teamspace.id);

	const [expiryDays, setExpiryDays] = useState("7");

	const [maxUses, setMaxUses] = useState("unlimited");

	const [createdLink, setCreatedLink] =
		useState<CreatedTeamspaceInviteLink | null>(null);

	const [linkToRevoke, setLinkToRevoke] = useState<TeamspaceInviteLink | null>(
		null,
	);

	if (!canManage) {
		return (
			<p className='py-6 text-center text-sm text-muted-foreground'>
				{t("ownersOnly")}
			</p>
		);
	}

	// Active links first, newest first within each group.
	const links = [...(linksQuery.data ?? [])].sort(
		(a, b) =>
			Number(b.status === "ACTIVE") - Number(a.status === "ACTIVE") ||
			b.createdAt.localeCompare(a.createdAt),
	);

	const handleCreate = () => {
		createMutation.mutate(
			{
				expires_at: new Date(
					Date.now() + Number(expiryDays) * DAY_MS - EXPIRY_SKEW_MARGIN_MS,
				).toISOString(),
				max_uses: maxUses === "unlimited" ? undefined : Number(maxUses),
			},
			{
				onSuccess: setCreatedLink,
				onError: (error) =>
					toast.error(
						getApiErrorMessage(error, t("createFailed")),
					),
			},
		);
	};

	const handleCopy = async (url: string) => {
		try {
			await navigator.clipboard.writeText(url);
			toast.success(t("copied"));
		} catch {
			toast.error(t("copyFailed"));
		}
	};

	const handleRevoke = () => {
		if (!linkToRevoke) return;

		revokeMutation.mutate(linkToRevoke.id, {
			onSuccess: () => {
				toast.success(t("revoked"));

				if (createdLink?.id === linkToRevoke.id) setCreatedLink(null);
			},
			onError: (error) =>
				toast.error(
					getApiErrorMessage(error, t("revokeFailed")),
				),
			onSettled: () => setLinkToRevoke(null),
		});
	};

	return (
		<div className='flex flex-col gap-6'>
			<section className='flex flex-col gap-3 rounded-lg border p-4'>
				<div>
					<h3 className='text-[13px] font-medium'>{t("createTitle")}</h3>

					<p className='mt-0.5 text-xs text-muted-foreground'>
						{t("createDescription")}
					</p>
				</div>

				<div className='flex flex-col gap-2 sm:flex-row'>
					<Select value={expiryDays} onValueChange={setExpiryDays}>
						<SelectTrigger
							className='gap-1.5 text-[13px] data-[size=default]:h-9 sm:w-auto sm:min-w-36 [&_svg]:size-3.5'
							aria-label={t("expiresAfter")}
						>
							<SelectValue />
						</SelectTrigger>

						<SelectContent>
							{EXPIRY_OPTIONS.map((days) => (
								<SelectItem key={days} value={days}>
									{t("expiresIn", { days: Number(days) })}
								</SelectItem>
							))}
						</SelectContent>
					</Select>

					<Select value={maxUses} onValueChange={setMaxUses}>
						<SelectTrigger
							className='gap-1.5 text-[13px] data-[size=default]:h-9 sm:w-32 [&_svg]:size-3.5'
							aria-label={t("maxUses")}
						>
							<SelectValue />
						</SelectTrigger>

						<SelectContent>
							{MAX_USES_OPTIONS.map((uses) => (
								<SelectItem key={uses} value={uses}>
									{uses === "unlimited"
										? t("noLimit")
										: t("uses", { count: Number(uses) })}
								</SelectItem>
							))}
						</SelectContent>
					</Select>

					<Button
						className='h-9 px-3.5 sm:ml-auto'
						disabled={createMutation.isPending}
						onClick={handleCreate}
					>
						<Link2 className='size-3.5' />
						{createMutation.isPending ? t("creating") : t("create")}
					</Button>
				</div>

				{createdLink && (
					<div className='flex flex-col gap-2 rounded-md bg-muted p-3'>
						<div className='flex gap-2'>
							<Input
								readOnly
								value={getShareUrl(createdLink)}
								aria-label={t("newLink")}
								className='h-9 bg-background px-2.5 text-xs text-muted-foreground md:text-xs'
								onFocus={(event) => event.currentTarget.select()}
							/>

							<Button
								variant='outline'
								className='h-9 shrink-0 bg-background'
								onClick={() => handleCopy(getShareUrl(createdLink))}
							>
								<Copy className='size-3.5' />
								{t("copy")}
							</Button>
						</div>

						<p className='text-xs text-muted-foreground'>
							{t("shownOnce")}
						</p>
					</div>
				)}
			</section>

			<section className='flex flex-col gap-1'>
				<h3 className='text-xs font-medium text-muted-foreground'>
					{t("count", { count: links.length })}
				</h3>

				{linksQuery.isLoading ? (
					<div className='flex flex-col gap-2 py-2' aria-busy='true'>
						<Skeleton className='h-10 w-full' />
						<Skeleton className='h-10 w-full' />
					</div>
				) : links.length === 0 ? (
					<p className='py-4 text-sm text-muted-foreground'>
						{t("empty")}
					</p>
				) : (
					<ul>
						{links.map((link) => {
							return (
								<li key={link.id} className='flex items-center gap-3 border-b py-2.5'>
									<span
										className={cn(
											"shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
											STATUS_CLASS_NAMES[link.status],
										)}
									>
										{t(`status.${link.status}`)}
									</span>

									<div className='min-w-0 flex-1 text-xs text-muted-foreground'>
										<p className='truncate'>
											{link.status === "ACTIVE"
												? t("expires", { date: formatDate(link.expiresAt) })
												: t("created", { date: formatDate(link.createdAt) })}
										</p>

										<p className='truncate'>
											{link.maxUses
												? t("usedOf", { count: link.useCount, max: link.maxUses })
												: t("used", { count: link.useCount })}
										</p>
									</div>

									{link.status === "ACTIVE" && (
										<Button
											variant='ghost'
											className='shrink-0 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive'
											onClick={() => setLinkToRevoke(link)}
										>
											{t("revoke")}
										</Button>
									)}
								</li>
							);
						})}
					</ul>
				)}
			</section>

			<ConfirmActionDialog
				open={linkToRevoke !== null}
				title={t("revokeTitle")}
				description={t("revokeDescription")}
				confirmLabel={t("revokeConfirm")}
				pendingLabel={t("revoking")}
				isPending={revokeMutation.isPending}
				onOpenChange={(open) => !open && setLinkToRevoke(null)}
				onConfirm={handleRevoke}
			/>
		</div>
	);
}

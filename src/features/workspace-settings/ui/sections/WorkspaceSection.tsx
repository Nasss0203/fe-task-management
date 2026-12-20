import { useQueryClient } from "@tanstack/react-query";
import { Check, Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import {
	useMoveWorkspaceToTrash,
	useSelectWorkspace,
	useUpdateWorkspace,
} from "@/entities/workspace/model/workspace.mutations";
import {
	useWorkspace,
	useWorkspaceAccess,
	workspaceKeys,
} from "@/entities/workspace/model/workspace.queries";
import type { Workspace } from "@/entities/workspace/model/workspace.types";
import { useUser } from "@/features/auth";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { Skeleton } from "@/shared/ui/skeleton";

import { useSettingsDialog } from "../../model/use-settings-dialog";
import {
	SettingsGroup,
	SettingsHeader,
	SettingsRow,
	formatSettingsDate,
} from "./settings-layout";
import DeletedWorkspacesGroup from "./DeletedWorkspacesGroup";
import WorkspaceExportGroup from "./WorkspaceExportGroup";

const DEFAULT_WORKSPACE_ICON = "🏠";
const WORKSPACE_ICON_CHOICES = [
	"🏠", "🏢", "🚀", "💼", "📁", "📚", "🧠", "💡",
	"🎯", "🛠️", "📈", "🧪", "🎨", "🌍", "🏆", "⭐",
	"🔥", "🌱", "🍀", "🌊", "⚡", "🎓", "🏫", "❤️",
];

interface WorkspaceSectionProps {
	workspaceId: string;
}

const WorkspaceSection = ({ workspaceId }: WorkspaceSectionProps) => {
	const t = useTranslations("settings.workspace");
	const tCommon = useTranslations("common");
	const locale = useLocale();
	const router = useRouter();
	const queryClient = useQueryClient();
	const { user, setUser } = useUser();
	const setSettingsOpen = useSettingsDialog((state) => state.setOpen);

	const { data: workspace, isLoading } = useWorkspace(workspaceId);
	const { data: access } = useWorkspaceAccess(workspaceId);
	const permissions = access?.permissions ?? [];
	const canUpdate = permissions.includes("workspace.update");
	const canDelete = permissions.includes("workspace.delete");

	const updateMutation = useUpdateWorkspace(workspaceId);
	const trashMutation = useMoveWorkspaceToTrash();
	const selectWorkspaceMutation = useSelectWorkspace();

	const [name, setName] = useState("");
	const [syncedName, setSyncedName] = useState<string>();
	const [copied, setCopied] = useState(false);
	const [iconPickerOpen, setIconPickerOpen] = useState(false);
	const [confirmOpen, setConfirmOpen] = useState(false);
	const [confirmText, setConfirmText] = useState("");

	if (workspace && workspace.name !== syncedName) {
		setSyncedName(workspace.name);
		setName(workspace.name);
	}

	if (isLoading || !workspace) {
		return (
			<div className='space-y-4'>
				<Skeleton className='h-8 w-40' />
				<Skeleton className='h-4 w-72' />
				<Skeleton className='mt-8 h-40 w-full' />
			</div>
		);
	}

	const trimmedName = name.trim();
	const nameChanged = trimmedName !== workspace.name;

	const saveName = () => {
		if (!nameChanged || !trimmedName || updateMutation.isPending) {
			setName(workspace.name);
			return;
		}
		updateMutation.mutate(
			{ name: trimmedName },
			{
				onSuccess: () => toast.success(t("renamed")),
				onError: (error) => {
					setName(workspace.name);
					toast.error(
						getApiErrorMessage(error, t("renameFailed")),
					);
				},
			},
		);
	};

	const saveIcon = (icon: string | null) => {
		setIconPickerOpen(false);
		if (icon === (workspace.icon ?? null)) return;
		updateMutation.mutate(
			{ icon },
			{
				onError: (error) =>
					toast.error(getApiErrorMessage(error, t("iconFailed"))),
			},
		);
	};

	const copyId = async () => {
		try {
			await navigator.clipboard.writeText(workspace.id);
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		} catch {
			toast.error(t("copyFailed"));
		}
	};

	const moveToTrash = async () => {
		try {
			await trashMutation.mutateAsync(workspaceId);
		} catch (error) {
			toast.error(
				getApiErrorMessage(error, t("trashFailed")),
			);
			return;
		}

		const remaining = (
			queryClient.getQueryData<Workspace[]>(workspaceKeys.all) ?? []
		).filter((item) => item.id !== workspaceId);
		const nextWorkspace = remaining[0];

		if (nextWorkspace) {
			try {
				await selectWorkspaceMutation.mutateAsync(nextWorkspace.id);
			} catch {
				if (user) setUser({ ...user, lastActiveWorkspaceId: nextWorkspace.id });
			}
		} else if (user) {
			setUser({ ...user, lastActiveWorkspaceId: null });
		}

		setConfirmOpen(false);
		setSettingsOpen(false);
		toast.success(t("trashed"));
		router.replace("/dashboard");
	};

	return (
		<div>
			<SettingsHeader
				title={t("title")}
				description={t("description")}
			/>

			<SettingsGroup title={t("general")}>
				<SettingsRow
					label={t("name")}
					description={
						canUpdate
							? t("nameHint")
							: t("nameOwnerOnly")
					}
				>
					<Input
						value={name}
						onChange={(event) => setName(event.target.value)}
						onBlur={saveName}
						onKeyDown={(event) => {
							if (event.key === "Enter") event.currentTarget.blur();
							if (event.key === "Escape") setName(workspace.name);
						}}
						maxLength={255}
						disabled={!canUpdate || updateMutation.isPending}
						aria-label={t("nameLabel")}
						aria-invalid={!trimmedName}
						className='h-[34px] w-full sm:w-[260px]'
					/>
				</SettingsRow>
				<SettingsRow
					label={t("icon")}
					description={t("iconDescription")}
				>
					<Popover open={iconPickerOpen} onOpenChange={setIconPickerOpen}>
						<PopoverTrigger asChild disabled={!canUpdate || updateMutation.isPending}>
							<button
								type='button'
								aria-label={t("changeIcon")}
								className='flex size-9 items-center justify-center rounded-lg bg-primary text-[15px] font-bold text-primary-foreground transition-colors enabled:hover:bg-primary/85 disabled:cursor-default'
							>
								{workspace.icon || DEFAULT_WORKSPACE_ICON}
							</button>
						</PopoverTrigger>
						<PopoverContent align='end' className='w-72 p-3'>
							<div className='mb-2 flex items-center justify-between'>
								<span className='text-xs font-medium text-muted-foreground'>
									{t("pickIcon")}
								</span>
								{workspace.icon && (
									<Button
										type='button'
										variant='ghost'
										size='xs'
										onClick={() => saveIcon(null)}
									>
										{t("reset")}
									</Button>
								)}
							</div>
							<div className='grid grid-cols-8 gap-1'>
								{WORKSPACE_ICON_CHOICES.map((choice) => (
									<button
										key={choice}
										type='button'
										onClick={() => saveIcon(choice)}
										className={cn(
											"flex size-8 items-center justify-center rounded-md text-lg transition-colors hover:bg-muted",
											workspace.icon === choice &&
												"bg-muted ring-1 ring-foreground/20",
										)}
									>
										{choice}
									</button>
								))}
							</div>
						</PopoverContent>
					</Popover>
				</SettingsRow>
			</SettingsGroup>

			<SettingsGroup title={t("details")}>
				<SettingsRow label={t("id")} description={t("idDescription")}>
					<div className='flex items-center gap-1.5'>
						<code className='max-w-56 truncate font-sans text-[13px] text-muted-foreground'>
							{workspace.id}
						</code>
						<Button
							variant='ghost'
							size='icon-sm'
							className='size-[26px] rounded-[5px] text-muted-foreground'
							onClick={copyId}
							aria-label={t("copyId")}
						>
							{copied ? <Check className='size-3.5' /> : <Copy className='size-3.5' />}
						</Button>
					</div>
				</SettingsRow>
				<SettingsRow label={t("created")}>
					<span className='text-[13.5px] text-muted-foreground'>
						{formatSettingsDate(workspace.createdAt, locale)}
					</span>
				</SettingsRow>
				<SettingsRow label={t("lastUpdated")}>
					<span className='text-[13.5px] text-muted-foreground'>
						{formatSettingsDate(workspace.updatedAt, locale)}
					</span>
				</SettingsRow>
			</SettingsGroup>

			{access?.membership_type === "MEMBER" && (
				<WorkspaceExportGroup workspaceId={workspaceId} />
			)}

			{canDelete && (
				<SettingsGroup>
					<SettingsRow
						label={t("trashLabel")}
						description={t("trashDescription")}
					>
						<Button
							variant='destructive'
							onClick={() => {
								setConfirmText("");
								setConfirmOpen(true);
							}}
						>
							{t("moveToTrash")}
						</Button>
					</SettingsRow>
				</SettingsGroup>
			)}

			<DeletedWorkspacesGroup />

			<AlertDialog
				open={confirmOpen}
				onOpenChange={(open) => !trashMutation.isPending && setConfirmOpen(open)}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t("confirmTitle", { name: workspace.name })}</AlertDialogTitle>
						<AlertDialogDescription>
							{t("confirmDescription")}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<Input
						value={confirmText}
						onChange={(event) => setConfirmText(event.target.value)}
						placeholder={workspace.name}
						aria-label={t("confirmLabel")}
					/>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={trashMutation.isPending}>
							{tCommon("cancel")}
						</AlertDialogCancel>
						<AlertDialogAction
							variant='destructive'
							disabled={
								trashMutation.isPending || confirmText.trim() !== workspace.name
							}
							onClick={(event) => {
								event.preventDefault();
								void moveToTrash();
							}}
						>
							{trashMutation.isPending ? t("moving") : t("moveToTrash")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
};

export default WorkspaceSection;

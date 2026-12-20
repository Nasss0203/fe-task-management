"use client";

import { useTranslations } from "next-intl";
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
import {
	CalendarDays,
	Copy,
	KanbanSquare,
	List,
	MoreHorizontal,
	Pencil,
	Table2,
	Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
	useDeleteDatabaseView,
	useDuplicateDatabaseView,
	useRenameDatabaseView,
} from "@/entities/database/model/database.mutations";

import {
	DatabaseViewType,
	type DatabaseView,
} from "@/entities/database/model/database.types";

import { Input } from "@/shared/ui/input";

import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";

interface DatabaseViewTabProps {
	databaseId: string;
	view: DatabaseView;
	active: boolean;
	onSelect: () => void;
	onDeleted?: (deletedViewId: string) => void;
	onDuplicated?: (view: DatabaseView) => void;
	readOnly?: boolean;
}

function ViewIcon({ type }: { type: DatabaseViewType }) {
	switch (type) {
		case DatabaseViewType.TABLE:
			return <Table2 className='size-3.5' />;

		case DatabaseViewType.BOARD:
			return <KanbanSquare className='size-3.5' />;

		case DatabaseViewType.CALENDAR:
			return <CalendarDays className='size-3.5' />;

		case DatabaseViewType.LIST:
			return <List className='size-3.5' />;
	}
}

export function DatabaseViewTab({
	databaseId,
	view,
	active,
	onSelect,
	onDeleted,
	onDuplicated,
	readOnly = false,
}: DatabaseViewTabProps) {
	const t = useTranslations("db.tab");
	const [open, setOpen] = useState(false);
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

	const [renaming, setRenaming] = useState(false);

	const [name, setName] = useState(view.name);

	const renameMutation = useRenameDatabaseView(databaseId);
	const deleteMutation = useDeleteDatabaseView(databaseId);
	const duplicateMutation = useDuplicateDatabaseView(databaseId);

	const duplicate = () => {
		duplicateMutation.mutate(view.id, {
			onSuccess: (copy) => {
				setOpen(false);
				onDuplicated?.(copy);
			},
			onError: () => toast.error(t("duplicateFailed")),
		});
	};

	useEffect(() => {
		setName(view.name);
	}, [view.name]);

	const saveName = () => {
		const nextName = name.trim();

		if (!nextName) {
			setName(view.name);
			setRenaming(false);
			return;
		}

		if (nextName === view.name) {
			setRenaming(false);
			return;
		}

		renameMutation.mutate(
			{
				viewId: view.id,
				name: nextName,
			},
			{
				onSuccess: () => {
					setRenaming(false);
					setOpen(false);
				},
			},
		);
	};
	return (
		<div
			className={[
				"group/view-tab flex h-7 shrink-0 items-center whitespace-nowrap rounded-md transition-colors",
				active
					? "bg-sidebar-accent text-foreground"
					: "text-muted-foreground hover:bg-accent hover:text-foreground",
			].join(" ")}
		>
			<button
				type='button'
				onClick={onSelect}
				className='flex h-full items-center gap-1.5 px-2.5 text-[13px] font-medium'
			>
				<ViewIcon type={view.type} />

				<span>{view.name}</span>
			</button>

			{!readOnly && (
				<Popover open={open} onOpenChange={setOpen}>
					<PopoverTrigger asChild>
						<button
							type='button'
							className='mr-1 flex size-5 items-center justify-center rounded-sm opacity-0 transition-opacity hover:bg-background/60 focus-visible:opacity-100 group-hover/view-tab:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100'
						>
							<MoreHorizontal className='size-4' />
						</button>
					</PopoverTrigger>

					<PopoverContent align='start' className='w-64 p-2'>
						{renaming ? (
							<div className='flex items-center gap-2'>
								<ViewIcon type={view.type} />

								<Input
									value={name}
									onChange={(event) =>
										setName(event.target.value)
									}
									onBlur={saveName}
									onKeyDown={(event) => {
										if (event.key === "Enter") {
											saveName();
										}

										if (event.key === "Escape") {
											setName(view.name);
											setRenaming(false);
										}
									}}
									autoFocus
									className='h-8'
								/>
							</div>
						) : (
							<button
								type='button'
								onClick={() => setRenaming(true)}
								className='flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted'
							>
								<Pencil className='size-4' />
								{t("rename")}
							</button>
						)}

						<button
							type='button'
							disabled={duplicateMutation.isPending}
							onClick={duplicate}
							className='flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted disabled:opacity-50'
						>
							<Copy className='size-4' />
							{t("duplicate")}
						</button>

						<div className='my-2 border-t' />

						<button
							type='button'
							disabled={deleteMutation.isPending}
							onClick={() => {
								setOpen(false);
								setDeleteDialogOpen(true);
							}}
							className='flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50'
						>
							<Trash2 className='size-4' />
							{t("deleteView")}
						</button>
					</PopoverContent>
				</Popover>
			)}
			<AlertDialog
				open={deleteDialogOpen}
				onOpenChange={setDeleteDialogOpen}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{t("deleteTitle", { name: view.name })}
						</AlertDialogTitle>

						<AlertDialogDescription>
							{t("deleteDescription")}
						</AlertDialogDescription>
					</AlertDialogHeader>

					<AlertDialogFooter>
						<AlertDialogCancel>{t("cancel")}</AlertDialogCancel>

						<AlertDialogAction
							disabled={deleteMutation.isPending}
							onClick={(event) => {
								event.preventDefault();

								deleteMutation.mutate(view.id, {
									onSuccess: () => {
										setDeleteDialogOpen(false);
										onDeleted?.(view.id);
									},
								});
							}}
							className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
						>
							{deleteMutation.isPending
								? t("deleting")
								: t("delete")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}

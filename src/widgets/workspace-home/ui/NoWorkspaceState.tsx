"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { CreateWorkspaceDialog } from "@/features/workspace-create";
import { DeletedWorkspacesGroup } from "@/features/workspace-settings";
import { Button } from "@/shared/ui/button";

import { WorkspaceWelcome } from "./WorkspaceWelcome";

interface NoWorkspaceStateProps {
	userName: string;
}

export function NoWorkspaceState({ userName }: NoWorkspaceStateProps) {
	const t = useTranslations("home.noWorkspace");
	const [createDialogOpen, setCreateDialogOpen] = useState(false);

	return (
		<>
			<WorkspaceWelcome workspaceName={t("title")} userName={userName} />

			<div className='flex flex-col items-start gap-4 rounded-xl border border-dashed border-border p-5'>
				<p className='text-sm text-muted-foreground'>{t("description")}</p>
				<Button
					type='button'
					size='sm'
					onClick={() => setCreateDialogOpen(true)}
				>
					<Plus />
					{t("create")}
				</Button>
			</div>

			<DeletedWorkspacesGroup />

			<CreateWorkspaceDialog
				open={createDialogOpen}
				onOpenChange={setCreateDialogOpen}
			/>
		</>
	);
}

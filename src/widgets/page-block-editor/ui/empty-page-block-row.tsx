"use client";

import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { useState } from "react";

import {
	useCreateDatabaseBlock,
	useCreatePageBlock,
	useCreatePageBlockColumns,
} from "@/entities/page-block/model/page-block.mutations";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";

import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";

import {
	PageBlockCommand,
	PageBlockCommandMenu,
} from "./page-block-command-menu";
import { usePageBlockEditor } from "./page-block-editor-context";

interface EmptyPageBlockRowProps {
	pageId: string;
	shareToken?: string;
}

export function EmptyPageBlockRow({ pageId, shareToken }: EmptyPageBlockRowProps) {
	const t = useTranslations("blocks");
	const [open, setOpen] = useState(false);

	const createBlockMutation = useCreatePageBlock(shareToken);
	const createDatabaseBlockMutation = useCreateDatabaseBlock();
	const createColumnsMutation = useCreatePageBlockColumns(shareToken);
	const { requestFocus } = usePageBlockEditor();

	const isPending =
		createBlockMutation.isPending || createDatabaseBlockMutation.isPending;

	const handleSelect = ({
		type,
		styleConfig,
		viewType,
		columnCount,
	}: PageBlockCommand) => {
		if (columnCount) {
			createColumnsMutation.mutate(
				{ pageId, parentBlockId: null, count: columnCount },
				{
					onSuccess: (firstBlockId) => {
						setOpen(false);
						requestFocus(firstBlockId);
					},
				},
			);
			return;
		}

		// Database cần tạo database + view trước rồi mới tạo block (giống các dòng khác)
		if (type === PageBlockType.DATABASE_VIEW) {
			if (shareToken) return;

			createDatabaseBlockMutation.mutate(
				{ pageId, parentBlockId: null, name: "Untitled", viewType },
				{ onSuccess: () => setOpen(false) },
			);
			return;
		}

		createBlockMutation.mutate(
			{
				pageId,
				parentBlockId: null,
				type,
				content: {},
				styleConfig: styleConfig ?? {},
				dataConfig: {},
			},
			{
				onSuccess: () => {
					setOpen(false);
				},
			},
		);
	};

	const startWriting = async () => {
		const created = await createBlockMutation.mutateAsync({
			pageId,
			parentBlockId: null,
			type: PageBlockType.TEXT,
			content: { text: "" },
		});
		requestFocus(created.id);
	};

	return (
		<div className='group flex min-h-10 w-full items-center'>
			<Popover open={open} onOpenChange={setOpen}>
				<PopoverTrigger asChild>
					<button
						type='button'
						aria-label={t("addBlock")}
						disabled={isPending}
						className='
              mr-2 flex size-7 items-center
              justify-center rounded-md
              text-muted-foreground
              opacity-0 transition-opacity
              hover:bg-muted
              hover:text-foreground
              disabled:opacity-50
              group-hover:opacity-100
            '
					>
						<Plus className='size-4' />
					</button>
				</PopoverTrigger>

				<PopoverContent
					side='bottom'
					align='start'
					className='
            w-auto border-0
            bg-transparent p-0
            shadow-none
          '
				>
					<PageBlockCommandMenu
						onSelect={handleSelect}
						allowDatabase={!shareToken}
					/>
				</PopoverContent>
			</Popover>

			<button
				type='button'
				disabled={isPending}
				onClick={() => void startWriting()}
				className='
          flex-1 cursor-text py-1 text-left
          text-sm
          text-muted-foreground/60
        '
			>
				{t("pressSlash")}
			</button>
		</div>
	);
}

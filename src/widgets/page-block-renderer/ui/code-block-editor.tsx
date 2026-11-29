"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import CodeMirror, { EditorView, oneDark, Prec } from "@uiw/react-codemirror";
import { useTheme } from "next-themes";

import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { python } from "@codemirror/lang-python";
import { sql } from "@codemirror/lang-sql";

import { Check, ChevronDown, Copy } from "lucide-react";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";

import {
	useCreatePageBlock,
	useUpdatePageBlock,
} from "@/entities/page-block/model/page-block.mutations";

import { PageBlockType } from "@/entities/page-block/model/page-block.types";

import { Button } from "@/shared/ui/button";

import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";

import { usePageBlockEditor } from "@/widgets/page-block-editor/ui/page-block-editor-context";

interface CodeBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
	showLanguage?: boolean;
}

const transparentEditorTheme = Prec.highest(
	EditorView.theme({
		"&": { backgroundColor: "transparent" },
		".cm-gutters": { backgroundColor: "transparent", border: "none" },
		".cm-activeLine": { backgroundColor: "transparent" },
		".cm-content": { padding: "2px 10px 14px" },
	}),
);

type CodeLanguage =
	| "plaintext"
	| "javascript"
	| "typescript"
	| "json"
	| "html"
	| "css"
	| "python"
	| "sql";

const LANGUAGE_OPTIONS: {
	value: CodeLanguage;
	label: string;
}[] = [
	{
		value: "plaintext",
		label: "Plain text",
	},
	{
		value: "javascript",
		label: "JavaScript",
	},
	{
		value: "typescript",
		label: "TypeScript",
	},
	{
		value: "json",
		label: "JSON",
	},
	{
		value: "html",
		label: "HTML",
	},
	{
		value: "css",
		label: "CSS",
	},
	{
		value: "python",
		label: "Python",
	},
	{
		value: "sql",
		label: "SQL",
	},
];

function getCode(block: PageBlockNode): string {
	const content = block.content;

	if (
		content &&
		typeof content === "object" &&
		!Array.isArray(content) &&
		"text" in content &&
		typeof content.text === "string"
	) {
		return content.text;
	}

	return "";
}

function getLanguage(block: PageBlockNode): CodeLanguage {
	const content = block.content;

	if (
		content &&
		typeof content === "object" &&
		!Array.isArray(content) &&
		"language" in content &&
		typeof content.language === "string"
	) {
		const language = content.language as CodeLanguage;

		if (LANGUAGE_OPTIONS.some((item) => item.value === language)) {
			return language;
		}
	}

	return "typescript";
}

export function CodeBlockEditor({
	block,
	shareToken,
	showLanguage = true,
}: CodeBlockEditorProps) {
	const t = useTranslations("blocks");
	const [value, setValue] = useState(() => getCode(block));

	const [language, setLanguage] = useState<CodeLanguage>(() =>
		getLanguage(block),
	);

	const [languageOpen, setLanguageOpen] = useState(false);

	const [copied, setCopied] = useState(false);

	const { resolvedTheme } = useTheme();

	const updateBlock = useUpdatePageBlock(shareToken);

	const createBlock = useCreatePageBlock(shareToken);

	const { requestFocus } = usePageBlockEditor();

	/**
	 * Khi chuyển sang block CODE khác.
	 */
	useEffect(() => {
		setValue(getCode(block));
		setLanguage(getLanguage(block));
	}, [block.id]);

	/**
	 * CodeMirror extension theo language.
	 */
	const extensions = useMemo(() => {
		switch (language) {
			case "javascript":
				return [
					javascript({
						jsx: true,
					}),
				];

			case "typescript":
				return [
					javascript({
						jsx: true,
						typescript: true,
					}),
				];

			case "json":
				return [json()];

			case "html":
				return [html()];

			case "css":
				return [css()];

			case "python":
				return [python()];

			case "sql":
				return [sql()];

			default:
				return [];
		}
	}, [language]);

	/**
	 * Autosave sau khi ngừng gõ 600ms.
	 */
	useEffect(() => {
		const currentText = getCode(block);

		const currentLanguage = getLanguage(block);

		if (value === currentText && language === currentLanguage) {
			return;
		}

		const timeout = window.setTimeout(() => {
			updateBlock.mutate({
				blockId: block.id,
				pageId: block.page_id,

				content: {
					text: value,
					language,
				},
			});
		}, 600);

		return () => {
			window.clearTimeout(timeout);
		};
	}, [value, language, block.id, block.page_id]);

	const saveNow = async () => {
		await updateBlock.mutateAsync({
			blockId: block.id,
			pageId: block.page_id,

			content: {
				text: value,
				language,
			},
		});
	};

	const handleCopy = async () => {
		await navigator.clipboard.writeText(value);

		setCopied(true);

		window.setTimeout(() => {
			setCopied(false);
		}, 1500);
	};

	/**
	 * Ctrl + Enter / Cmd + Enter
	 * => thoát CODE và tạo TEXT phía dưới.
	 */
	const createTextBelow = async () => {
		await saveNow();

		const newBlock = await createBlock.mutateAsync({
			pageId: block.page_id,

			parentBlockId: block.parent_block_id,

			afterBlockId: block.id,

			type: PageBlockType.TEXT,

			content: {
				text: "",
			},

			styleConfig: {},
			dataConfig: {},
		});

		requestFocus(newBlock.id);
	};

	return (
		<div
			className='
                relative
                w-full
                overflow-hidden
                rounded-lg
                border
                border-border
                bg-[#f6f6f5]
                dark:bg-[#232220]
            '
		>
			{/* Toolbar */}
			<div
				className='
                    flex
                    items-center
                    gap-1
                    border-b
                    border-border
                    px-3
                    py-2
                '
			>
				{/* Language */}
				{showLanguage && (
				<Popover open={languageOpen} onOpenChange={setLanguageOpen}>
					<PopoverTrigger asChild>
						<Button
							type='button'
							variant='ghost'
							size='sm'
							className='
                                h-4
                                gap-1
                                rounded
                                px-0
                                text-xs
                                font-normal
                                text-muted-foreground
                                hover:bg-transparent
                                hover:text-foreground
                            '
						>
							{
								LANGUAGE_OPTIONS.find(
									(item) => item.value === language,
								)?.label
							}

							<ChevronDown className='size-3 text-muted-foreground' />
						</Button>
					</PopoverTrigger>

					<PopoverContent
						side='bottom'
						align='start'
						className='w-48 p-1'
					>
						{LANGUAGE_OPTIONS.map((item) => (
							<button
								key={item.value}
								type='button'
								onClick={() => {
									setLanguage(item.value);

									setLanguageOpen(false);
								}}
								className='
                                        flex
                                        w-full
                                        items-center
                                        justify-between
                                        rounded-md
                                        px-2
                                        py-1.5
                                        text-left
                                        text-[13px]
                                        hover:bg-accent
                                    '
							>
								<span>{item.value === "plaintext" ? t("plainText") : item.label}</span>

								{language === item.value && (
									<Check className='size-3.5' />
								)}
							</button>
						))}
					</PopoverContent>
				</Popover>
				)}

				{/* Copy */}
				<Button
					type='button'
					variant='ghost'
					size='sm'
					onClick={() => {
						void handleCopy();
					}}
					className='ml-auto h-4 gap-1 px-0 text-xs font-normal text-muted-foreground hover:bg-transparent hover:text-foreground'
					title={t("copyCode")}
				>
					{copied ? (
						<Check className='size-[13px]' />
					) : (
						<Copy className='size-[13px]' />
					)}
					{t("copyCode")}
				</Button>
			</div>

			{/* Editor */}
			<div
				className='relative z-10 w-full pointer-events-auto'
				onMouseDown={(event) => {
					event.stopPropagation();
				}}
				onClick={(event) => {
					event.stopPropagation();
				}}
			>
				<CodeMirror
					value={value}
					theme={resolvedTheme === "dark" ? oneDark : "light"}
					extensions={[transparentEditorTheme, ...extensions]}
					basicSetup={{
						lineNumbers: false,
						foldGutter: false,
						highlightActiveLine: false,
						highlightActiveLineGutter: false,
						bracketMatching: true,
						closeBrackets: true,
						autocompletion: false,
					}}
					onChange={(nextValue) => {
						setValue(nextValue);
					}}
					className='
    w-full

    [&_.cm-editor]:bg-transparent
    [&_.cm-editor]:outline-none

    [&_.cm-scroller]:min-h-[40px]
    [&_.cm-scroller]:font-mono
    [&_.cm-scroller]:text-[13px]
    [&_.cm-scroller]:leading-[21px]

    [&_.cm-content]:min-h-[40px]
    [&_.cm-content]:px-3.5
    [&_.cm-content]:py-3
    [&_.cm-content]:pr-40

    [&_.cm-activeLine]:bg-transparent
    [&_.cm-gutters]:hidden
  '
				/>
			</div>
		</div>
	);
}

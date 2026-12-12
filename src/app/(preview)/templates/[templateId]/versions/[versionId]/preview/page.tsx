"use client";

import axios from "axios";
import { ArrowLeft, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { usePublicTemplatePreview } from "@/entities/template/model/template.queries";
import { useUser } from "@/features/auth";
import { useTemplateSandboxStore } from "@/features/template-preview/model/sandbox/template-sandbox.store";
import { Button } from "@/shared/ui/button";
import {
	TemplateDemoEditor,
	useResetTemplateDemo,
} from "@/widgets/template-demo-editor/ui/template-demo-editor";

export default function PublicTemplatePreviewPage() {
	const t = useTranslations("templateDemo");
	const params = useParams<{
		templateId: string;
		versionId: string;
	}>();

	const { user } = useUser();
	const back = useSearchParams().get("back");
	// Only in-app gallery pages are valid return targets.
	const backHref =
		back && /^\/(dashboard\/)?templates\/[\w-]+$/.test(back)
			? back
			: `/templates/${params.templateId}`;
	// Claim, purchase and use all happen on the detail page.
	const ctaHref = user ? backHref : "/sign-up";

	const {
		data: snapshot,
		isLoading,
		isError,
		error,
	} = usePublicTemplatePreview(params.templateId, params.versionId);
	const sessionKey = `${params.templateId}:${params.versionId}`;
	const ready = useTemplateSandboxStore(
		(state) => state.sessionKey === sessionKey && Boolean(state.current),
	);
	const initialize = useTemplateSandboxStore((state) => state.initialize);
	const resetDemo = useResetTemplateDemo();

	useEffect(() => {
		if (snapshot) initialize(params.templateId, params.versionId, snapshot);
	}, [snapshot, params.templateId, params.versionId, initialize]);

	// Keep the session in memory on unmount so navigation Back retains local changes.
	if (isLoading || (snapshot && !ready)) {
		return (
			<div className='flex min-h-screen items-center justify-center bg-background'>
				<p className='text-sm text-muted-foreground'>
					{t("loading")}
				</p>
			</div>
		);
	}

	if (isError || !ready) {
		const status = axios.isAxiosError(error) ? error.response?.status : undefined;
		return (
			<div
				role='alert'
				className='flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center'
			>
				<p className='text-sm text-muted-foreground'>
					{status === 400 || status === 404
						? t("notFound")
						: t("loadFailed")}
				</p>
				<Link href={backHref} className='text-sm text-primary underline'>
					{t("back")}
				</Link>
			</div>
		);
	}

	return (
		<div className='min-h-screen w-full min-w-0 bg-background text-foreground'>
			{/* Immersive document header toolbar - independent marketplace shell */}
			<header className='sticky top-0 z-30 w-full border-b border-border/70 bg-background/95 backdrop-blur-xs'>
				<div className='flex h-14 w-full items-center justify-between px-6 sm:px-8 lg:px-12'>
					<Link
						href={backHref}
						className='inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground'
					>
						<ArrowLeft className='size-4' />
						{t("back")}
					</Link>

					<div className='flex items-center gap-2'>
						<Button
							size='sm'
							variant='ghost'
							className='h-9 rounded-lg px-3 font-medium'
							onClick={resetDemo}
						>
							<RotateCcw className='size-4' />
							{t("reset")}
						</Button>
						<Link href={ctaHref}>
							<Button size='sm' className='h-9 rounded-lg px-4 font-medium shadow-xs'>
								{t("get")}
							</Button>
						</Link>
					</div>
				</div>
			</header>

			{snapshot?.isDemo && (
				<div
					role='note'
					className='border-b border-border/70 bg-muted/40 px-6 py-2.5 text-center text-sm text-muted-foreground sm:px-8 lg:px-12'
				>
					{snapshot.demoScope === "LIMITED"
						? t("limited", { hidden: formatHidden(t, snapshot.hiddenContent) })
						: t("demoVersion")}
				</div>
			)}

			{/* Outer document canvas */}
			<main className='w-full min-w-0 pb-24'>
				<TemplateDemoEditor />
			</main>
		</div>
	);
}

function formatHidden(
	t: ReturnType<typeof useTranslations<"templateDemo">>,
	hidden?: { blocks: number; rows: number },
) {
	const sections =
		hidden && hidden.blocks > 0 ? t("sections", { count: hidden.blocks }) : "";
	const rows = hidden && hidden.rows > 0 ? t("rows", { count: hidden.rows }) : "";
	if (sections && rows) return t("sectionsAndRows", { sections, rows });
	return sections || rows || t("someContent");
}

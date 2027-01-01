"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import {
	Check,
	CheckCircle2,
	ChevronRight,
	Database,
	FileText,
	Globe,
	LayoutGrid,
	Send,
	Shield,
	Sparkles,
	Table,
} from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";

export function ProductPreview() {
	const t = useTranslations("landing.productPreview");
	const [activeView, setActiveView] = useState<"doc" | "table" | "board" | "ai">("doc");

	return (
		<div className='flex h-[560px] sm:h-[620px] w-full text-foreground bg-background select-none overflow-hidden'>
			{/* Mini Dashboard Sidebar */}
			<div className='w-48 sm:w-60 border-r border-border/60 bg-muted/20 p-3 hidden md:flex flex-col gap-4 shrink-0'>
				{/* Workspace Switcher */}
				<div className='flex items-center justify-between p-2 rounded-lg bg-card border border-border/60 shadow-xs'>
					<div className='flex items-center gap-2 min-w-0'>
						<div className='h-6 w-6 rounded-md bg-[#5e6ad2] text-white flex items-center justify-center font-semibold text-xs'>
							T
						</div>
						<div className='truncate'>
							<div className='text-xs font-semibold leading-tight truncate text-foreground'>
								{t("workspace")}
							</div>
							<div className='text-[10px] text-muted-foreground'>{t("plan")}</div>
						</div>
					</div>
					<Badge variant='outline' className='text-[9px] px-1.5 py-0 h-4 border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'>
						{t("active")}
					</Badge>
				</div>

				{/* Quick Nav Items */}
				<div className='space-y-0.5 text-xs text-muted-foreground font-medium'>
					<button
						type='button'
						onClick={() => setActiveView("doc")}
						className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors text-left ${
							activeView === "doc"
								? "bg-secondary text-foreground font-semibold"
								: "hover:bg-muted/60 hover:text-foreground"
						}`}
					>
						<FileText className={`h-3.5 w-3.5 ${activeView === "doc" ? "text-[#5e6ad2]" : "text-muted-foreground"}`} />
						<span>{t("documentPage")}</span>
					</button>

					<button
						type='button'
						onClick={() => setActiveView("table")}
						className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors text-left ${
							activeView === "table"
								? "bg-secondary text-foreground font-semibold"
								: "hover:bg-muted/60 hover:text-foreground"
						}`}
					>
						<Table className={`h-3.5 w-3.5 ${activeView === "table" ? "text-[#5e6ad2]" : "text-muted-foreground"}`} />
						<span>{t("databaseTable")}</span>
					</button>

					<button
						type='button'
						onClick={() => setActiveView("board")}
						className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors text-left ${
							activeView === "board"
								? "bg-secondary text-foreground font-semibold"
								: "hover:bg-muted/60 hover:text-foreground"
						}`}
					>
						<LayoutGrid className={`h-3.5 w-3.5 ${activeView === "board" ? "text-[#5e6ad2]" : "text-muted-foreground"}`} />
						<span>{t("databaseBoard")}</span>
					</button>

					<button
						type='button'
						onClick={() => setActiveView("ai")}
						className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors text-left ${
							activeView === "ai"
								? "bg-secondary text-foreground font-semibold"
								: "hover:bg-muted/60 hover:text-foreground"
						}`}
					>
						<Sparkles className={`h-3.5 w-3.5 ${activeView === "ai" ? "text-[#5e6ad2]" : "text-muted-foreground"}`} />
						<span>{t("aiAssistant")}</span>
					</button>
				</div>

				{/* Teamspaces Section */}
				<div className='mt-2'>
					<div className='px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-1.5'>
						{t("teamspaces")}
					</div>
					<div className='space-y-0.5 text-xs text-muted-foreground'>
						<div className='flex items-center justify-between px-2.5 py-1 rounded-md bg-secondary/60 text-foreground font-medium'>
							<span className='flex items-center gap-2 truncate'>
								<span className='h-1.5 w-1.5 rounded-full bg-indigo-500' />
								{t("engineering")}
							</span>
							<span className='text-[10px] text-muted-foreground'>{t("docs12")}</span>
						</div>
						<div className='flex items-center justify-between px-2.5 py-1 rounded-md hover:bg-muted/40'>
							<span className='flex items-center gap-2 truncate'>
								<span className='h-1.5 w-1.5 rounded-full bg-sky-500' />
								{t("productSpecs")}
							</span>
							<span className='text-[10px] text-muted-foreground'>{t("docs8")}</span>
						</div>
						<div className='flex items-center justify-between px-2.5 py-1 rounded-md hover:bg-muted/40'>
							<span className='flex items-center gap-2 truncate'>
								<span className='h-1.5 w-1.5 rounded-full bg-amber-500' />
								{t("handbook")}
							</span>
							<span className='text-[10px] text-muted-foreground'>{t("docs6")}</span>
						</div>
					</div>
				</div>

				{/* Workspace Sync Status */}
				<div className='mt-auto p-2.5 rounded-lg border border-border/60 bg-background/60'>
					<div className='flex items-center justify-between text-[11px] font-medium text-foreground mb-1'>
						<span className='flex items-center gap-1.5 text-foreground'>
							<span className='h-1.5 w-1.5 rounded-full bg-emerald-500' />
							{t("synced")}
						</span>
						<span className='font-mono text-[10px] text-muted-foreground'>{t("live")}</span>
					</div>
					<div className='text-[10px] text-muted-foreground'>
						{t("upToDate")}
					</div>
				</div>
			</div>

			{/* Main Workspace Viewport */}
			<div className='flex-1 flex flex-col min-w-0 bg-background overflow-hidden'>
				{/* Top Workspace Header Bar */}
				<div className='h-12 border-b border-border/60 px-4 flex items-center justify-between shrink-0 bg-background'>
					{/* Breadcrumbs */}
					<div className='hidden items-center gap-1.5 text-xs text-muted-foreground truncate sm:flex'>
						<span className='hover:text-foreground cursor-pointer'>{t("engineering")}</span>
						<ChevronRight className='h-3 w-3 opacity-60' />
						<span className='font-semibold text-foreground truncate'>
							{activeView === "doc" && t("rfcTitle")}
							{activeView === "table" && t("hubDatabase")}
							{activeView === "board" && t("boardTitle")}
							{activeView === "ai" && t("aiTitle")}
						</span>
					</div>

					{/* View Switcher Tabs */}
					<div className='flex items-center gap-1 rounded-lg border border-border/60 p-0.5 bg-muted/40'>
						<button
							type='button'
							onClick={() => setActiveView("doc")}
							className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
								activeView === "doc"
									? "bg-background text-foreground shadow-xs font-semibold"
									: "text-muted-foreground hover:text-foreground"
							}`}
						>
							{t("tabDocument")}
						</button>
						<button
							type='button'
							onClick={() => setActiveView("table")}
							className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
								activeView === "table"
									? "bg-background text-foreground shadow-xs font-semibold"
									: "text-muted-foreground hover:text-foreground"
							}`}
						>
							{t("tabTable")}
						</button>
						<button
							type='button'
							onClick={() => setActiveView("board")}
							className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
								activeView === "board"
									? "bg-background text-foreground shadow-xs font-semibold"
									: "text-muted-foreground hover:text-foreground"
							}`}
						>
							{t("tabBoard")}
						</button>
						<button
							type='button'
							onClick={() => setActiveView("ai")}
							className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors flex items-center gap-1 ${
								activeView === "ai"
									? "bg-background text-foreground shadow-xs font-semibold"
									: "text-muted-foreground hover:text-foreground"
							}`}
						>
							<Sparkles className='h-3 w-3 text-muted-foreground' />
							AI
						</button>
					</div>
				</div>

				{/* VIEW 1: DOCUMENT PAGE */}
				{activeView === "doc" && (
					<div className='flex-1 p-6 sm:p-8 overflow-auto max-w-2xl mx-auto w-full'>
						<div className='space-y-5'>
							<div className='text-2xl sm:text-3xl font-bold tracking-tight text-foreground'>
								{t("rfcTitle")}
							</div>

							<p className='text-xs sm:text-sm text-muted-foreground leading-relaxed'>
								{t("rfcText")}
							</p>

							{/* Callout box */}
							<div className='rounded-lg border border-[#5e6ad2]/25 bg-[#eeeffc]/60 dark:border-indigo-400/25 dark:bg-indigo-500/12 p-3.5 text-xs text-foreground flex gap-3 items-start'>
								<Sparkles className='h-4 w-4 shrink-0 mt-0.5 text-[#5e6ad2] dark:text-indigo-300' />
								<div>
									<span className='font-semibold'>{t("shared")}</span> {t("sharedText")}
								</div>
							</div>

							{/* Code block */}
							<div className='rounded-lg border border-border/70 bg-muted/40 p-3.5 font-mono text-[11px] text-foreground space-y-1'>
								<div className='text-muted-foreground text-[10px] mb-1'>{"// Edge proxy hostname resolution"}</div>
								<div><code>GET https://acme-docs.taskmanly.app/architecture</code></div>
								<div className='text-emerald-600 dark:text-emerald-400'>&rarr; 200 OK (Edge Cache HIT, 18ms)</div>
							</div>

							{/* Checklist items */}
							<div className='space-y-2 pt-2'>
								<div className='text-xs font-semibold text-foreground uppercase tracking-wider'>
									{t("milestones")}
								</div>
								<div className='space-y-1.5 text-xs'>
									<div className='flex items-center gap-2.5 text-foreground'>
										<div className='h-4 w-4 rounded bg-[#5e6ad2] text-white flex items-center justify-center text-[10px]'>
											<Check className='h-3 w-3' />
										</div>
										<span className='line-through text-muted-foreground'>
											{t("milestone1")}
										</span>
									</div>
									<div className='flex items-center gap-2.5 text-foreground'>
										<div className='h-4 w-4 rounded bg-[#5e6ad2] text-white flex items-center justify-center text-[10px]'>
											<Check className='h-3 w-3' />
										</div>
										<span className='line-through text-muted-foreground'>
											{t("milestone2")}
										</span>
									</div>
									<div className='flex items-center gap-2.5 text-foreground'>
										<div className='h-4 w-4 rounded border border-border bg-card flex items-center justify-center text-[10px]' />
										<span>{t("milestone3")}</span>
									</div>
								</div>
							</div>
						</div>
					</div>
				)}

				{/* VIEW 2: DATABASE TABLE */}
				{activeView === "table" && (
					<div className='flex-1 p-4 sm:p-6 overflow-auto'>
						<div className='rounded-xl border border-border/80 bg-card overflow-hidden text-xs shadow-xs'>
							<table className='w-full border-collapse text-left'>
								<thead>
									<tr className='border-b border-border/60 bg-muted/30 text-muted-foreground font-semibold'>
										<th className='py-2.5 px-3'>{t("colName")}</th>
										<th className='py-2.5 px-3'>{t("colCategory")}</th>
										<th className='py-2.5 px-3'>{t("colStatus")}</th>
										<th className='py-2.5 px-3'>{t("colAuthor")}</th>
										<th className='py-2.5 px-3'>{t("colUpdated")}</th>
									</tr>
								</thead>
								<tbody className='divide-y divide-border/50 text-foreground'>
									<tr className='hover:bg-muted/20 transition-colors'>
										<td className='py-3 px-3 font-medium flex items-center gap-2'>
											<FileText className='h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400' />
											{t("onboarding")}
										</td>
										<td className='py-3 px-3'>
											<span className='rounded-md bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300'>
												{t("catHandbook")}
											</span>
										</td>
										<td className='py-3 px-3'>
											<Badge variant='secondary' className='text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-none'>
												{t("published")}
											</Badge>
										</td>
										<td className='py-3 px-3 text-muted-foreground'>Alex V.</td>
										<td className='py-3 px-3 text-muted-foreground font-mono text-[11px]'>{t("hours2")}</td>
									</tr>
									<tr className='hover:bg-muted/20 transition-colors'>
										<td className='py-3 px-3 font-medium flex items-center gap-2'>
											<Database className='h-3.5 w-3.5 text-sky-600 dark:text-sky-400' />
											{t("apiSpecs")}
										</td>
										<td className='py-3 px-3'>
											<span className='rounded-md bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-700 dark:text-sky-300'>
												{t("catSpecs")}
											</span>
										</td>
										<td className='py-3 px-3'>
											<Badge variant='secondary' className='text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border-none'>
												{t("inReview")}
											</Badge>
										</td>
										<td className='py-3 px-3 text-muted-foreground'>Nam N.</td>
										<td className='py-3 px-3 text-muted-foreground font-mono text-[11px]'>{t("yesterday")}</td>
									</tr>
									<tr className='hover:bg-muted/20 transition-colors'>
										<td className='py-3 px-3 font-medium flex items-center gap-2'>
											<Globe className='h-3.5 w-3.5 text-amber-600 dark:text-amber-400' />
											{t("subdomainDocs")}
										</td>
										<td className='py-3 px-3'>
											<span className='rounded-md bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300'>
												{t("catPublishing")}
											</span>
										</td>
										<td className='py-3 px-3'>
											<Badge variant='secondary' className='text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-none'>
												{t("published")}
											</Badge>
										</td>
										<td className='py-3 px-3 text-muted-foreground'>Sara K.</td>
										<td className='py-3 px-3 text-muted-foreground font-mono text-[11px]'>{t("days3")}</td>
									</tr>
									<tr className='hover:bg-muted/20 transition-colors'>
										<td className='py-3 px-3 font-medium flex items-center gap-2'>
											<Shield className='h-3.5 w-3.5 text-violet-600 dark:text-violet-400' />
											{t("accessPolicy")}
										</td>
										<td className='py-3 px-3'>
											<span className='rounded-md bg-violet-500/10 px-2 py-0.5 text-[10px] font-medium text-violet-700 dark:text-violet-300'>
												{t("catSecurity")}
											</span>
										</td>
										<td className='py-3 px-3'>
											<Badge variant='secondary' className='text-[10px] bg-muted text-muted-foreground border-none'>
												{t("draft")}
											</Badge>
										</td>
										<td className='py-3 px-3 text-muted-foreground'>Alex V.</td>
										<td className='py-3 px-3 text-muted-foreground font-mono text-[11px]'>{t("oct1")}</td>
									</tr>
								</tbody>
							</table>
						</div>
					</div>
				)}

				{/* VIEW 3: DATABASE BOARD VIEW (Grouped by Status) */}
				{activeView === "board" && (
					<div className='flex-1 p-4 overflow-x-auto flex gap-4 bg-muted/10'>
						{/* Group: Draft */}
						<div className='w-64 shrink-0 flex flex-col gap-2.5'>
							<div className='flex items-center justify-between px-1 text-xs font-semibold text-muted-foreground'>
								<span className='flex items-center gap-1.5'>
									<span className='h-2 w-2 rounded-full bg-slate-400' />
									{t("drafting")}
								</span>
								<span className='text-[11px] font-mono'>1</span>
							</div>

							<div className='p-3.5 rounded-xl border border-border/80 bg-card shadow-xs space-y-2'>
								<Badge variant='outline' className='text-[10px] text-violet-700 dark:text-violet-300 bg-violet-500/10 border-violet-500/20'>
									{t("catSecurity")}
								</Badge>
								<div className='text-xs font-semibold text-foreground leading-snug'>
									{t("rolePolicy")}
								</div>
								<div className='flex items-center justify-between pt-1 text-[11px] text-muted-foreground'>
									<span>{t("updatedToday")}</span>
									<div className='h-5 w-5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[10px] font-semibold flex items-center justify-center border border-violet-500/25'>
										AV
									</div>
								</div>
							</div>
						</div>

						{/* Group: In Review */}
						<div className='w-64 shrink-0 flex flex-col gap-2.5'>
							<div className='flex items-center justify-between px-1 text-xs font-semibold text-muted-foreground'>
								<span className='flex items-center gap-1.5'>
									<span className='h-2 w-2 rounded-full bg-amber-500' />
									{t("inReview")}
								</span>
								<span className='text-[11px] font-mono'>1</span>
							</div>

							<div className='p-3.5 rounded-xl border border-border/80 bg-card shadow-xs space-y-2'>
								<Badge variant='outline' className='text-[10px] text-sky-700 dark:text-sky-300 bg-sky-500/10 border-sky-500/20'>
									{t("catSpecifications")}
								</Badge>
								<div className='text-xs font-semibold text-foreground leading-snug'>
									{t("apiSpecV2")}
								</div>
								<div className='flex items-center justify-between pt-1 text-[11px] text-muted-foreground'>
									<span>{t("reviewers")}</span>
									<div className='h-5 w-5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-semibold flex items-center justify-center border border-sky-500/25'>
										NN
									</div>
								</div>
							</div>
						</div>

						{/* Group: Published */}
						<div className='w-64 shrink-0 flex flex-col gap-2.5'>
							<div className='flex items-center justify-between px-1 text-xs font-semibold text-muted-foreground'>
								<span className='flex items-center gap-1.5'>
									<span className='h-2 w-2 rounded-full bg-emerald-500' />
									{t("published")}
								</span>
								<span className='text-[11px] font-mono'>2</span>
							</div>

							<div className='p-3.5 rounded-xl border border-border/80 bg-card shadow-xs space-y-2'>
								<Badge variant='outline' className='text-[10px] text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 border-indigo-500/20'>
									{t("catHandbook")}
								</Badge>
								<div className='text-xs font-semibold text-foreground leading-snug'>
									{t("onboarding")}
								</div>
								<div className='flex items-center justify-between pt-1 text-[11px] text-muted-foreground'>
									<span>{t("siteLive")}</span>
									<CheckCircle2 className='h-3.5 w-3.5 text-emerald-500' />
								</div>
							</div>

							<div className='p-3.5 rounded-xl border border-border/80 bg-card shadow-xs space-y-2'>
								<Badge variant='outline' className='text-[10px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/20'>
									{t("catPublishing")}
								</Badge>
								<div className='text-xs font-semibold text-foreground leading-snug'>
									{t("subdomainDocs")}
								</div>
								<div className='flex items-center justify-between pt-1 text-[11px] text-muted-foreground'>
									<span>{t("sharedExternally")}</span>
									<CheckCircle2 className='h-3.5 w-3.5 text-emerald-500' />
								</div>
							</div>
						</div>
					</div>
				)}

				{/* VIEW 4: AI ASSISTANT */}
				{activeView === "ai" && (
					<div className='flex-1 p-5 overflow-auto flex flex-col justify-between max-w-xl mx-auto w-full'>
						<div className='space-y-4'>
							{/* User query bubble */}
							<div className='flex items-start gap-2.5 justify-end'>
								<div className='rounded-xl rounded-tr-none bg-[#5e6ad2] px-3.5 py-2.5 text-xs text-white max-w-[85%] font-medium'>
									{t("aiPrompt")}
								</div>
							</div>

							{/* AI Response bubble */}
							<div className='flex items-start gap-2.5'>
								<div className='h-6 w-6 rounded-md bg-[#eeeffc] text-[#5e6ad2] dark:bg-indigo-500/20 dark:text-indigo-300 flex items-center justify-center shrink-0 border border-[#5e6ad2]/25'>
									<Sparkles className='h-3.5 w-3.5' />
								</div>
								<div className='rounded-xl rounded-tl-none border border-border/80 bg-muted/30 p-4 text-xs text-foreground space-y-2.5 max-w-[90%] shadow-xs'>
									<div className='font-bold text-foreground'>
										{t("aiSpec")}
									</div>
									<p className='text-muted-foreground text-[11px] leading-relaxed'>
										{t("aiIntro")}
									</p>
									<ul className='space-y-1.5 text-[11px] text-foreground'>
										<li className='flex items-center gap-2'>
											<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
											<strong>{t("aiOverview")}</strong> {t("aiOverviewText")}
										</li>
										<li className='flex items-center gap-2'>
											<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
											<strong>{t("aiSecurity")}</strong> {t("aiSecurityText")}
										</li>
										<li className='flex items-center gap-2'>
											<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
											<strong>{t("aiModel")}</strong> {t("aiModelText")}
										</li>
									</ul>
									<div className='pt-2 flex items-center gap-2'>
										<Button size='sm' className='h-7 text-[11px] rounded-md bg-[#5e6ad2] text-white hover:bg-[#525ec4]'>
											{t("aiInsert")}
										</Button>
										<Button size='sm' variant='outline' className='h-7 text-[11px] rounded-md'>
											{t("aiCopy")}
										</Button>
									</div>
								</div>
							</div>
						</div>

						{/* Prompt composer */}
						<div className='mt-4 flex items-center gap-2 rounded-lg border border-border/80 bg-card p-1.5 px-3 shadow-xs'>
							<input
								type='text'
								placeholder={t("aiPlaceholder")}
								className='flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none'
								readOnly
							/>
							<Button size='icon' className='h-7 w-7 rounded-md bg-[#5e6ad2] text-white hover:bg-[#525ec4] shrink-0'>
								<Send className='h-3.5 w-3.5' />
							</Button>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}

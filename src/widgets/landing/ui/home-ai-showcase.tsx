"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import {
	AlignLeft,
	ArrowRight,
	Check,
	CheckCircle2,
	FileText,
	HelpCircle,
	Lightbulb,
	Send,
	Sparkles,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";

const AI_CAPABILITIES_LIST = [
	{
		id: "draft",
		icon: FileText,
	},
	{
		id: "actions",
		icon: CheckCircle2,
	},
	{
		id: "brainstorm",
		icon: Lightbulb,
	},
	{
		id: "summarize",
		icon: AlignLeft,
	},
	{
		id: "answer",
		icon: HelpCircle,
	},
];

export function HomeAiShowcase() {
	const t = useTranslations("landing.homeAi");
	const [applied, setApplied] = useState(false);

	return (
		<section className='py-20 sm:py-28 relative overflow-hidden'>
			<div className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8'>
				{/* Section Header */}
				<div className='mx-auto max-w-2xl text-center mb-14 sm:mb-16'>
					<div className='inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-2xs mb-4'>
						<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
						{t("eyebrow")}
					</div>
					<h2 className='text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground'>
						{t("title")}
					</h2>
					<p className='mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed'>
						{t("description")}
					</p>
				</div>

				<div className='grid grid-cols-1 lg:grid-cols-12 gap-10 items-center'>
					{/* Left: Interactive Chat UI Mockup (7 cols - Double-bezel frame) */}
					<div className='lg:col-span-7 rounded-2xl border border-border/80 bg-muted/35 p-2 shadow-xs'>
						<div className='rounded-xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs relative overflow-hidden'>
							{/* Top chat header */}
							<div className='flex items-center justify-between pb-4 border-b border-border/60 text-xs'>
								<div className='flex items-center gap-2.5'>
									<div className='h-7 w-7 rounded-lg bg-[#eeeffc] text-[#5e6ad2] dark:bg-indigo-500/20 dark:text-indigo-300 flex items-center justify-center'>
										<Sparkles className='h-4 w-4' />
									</div>
									<div>
										<div className='font-semibold text-foreground'>{t("assistant")}</div>
										<div className='text-[10px] text-muted-foreground'>{t("assistantNote")}</div>
									</div>
								</div>
								<Badge variant='outline' className='text-[10px] border-border bg-muted/50 text-foreground gap-1.5'>
									<span className='h-1.5 w-1.5 rounded-full bg-emerald-500' />
									{t("liveContext")}
								</Badge>
							</div>

							{/* Dialogue thread */}
							<div className='my-5 space-y-4 text-xs'>
								{/* User query (matches Figma Ask AI user bubble) */}
								<div className='flex justify-end'>
									<div className='rounded-2xl rounded-tr-xs bg-muted px-4 py-2.5 text-xs text-foreground max-w-[85%] font-normal border border-border/60'>
										{t("prompt")}
									</div>
								</div>

								{/* AI Response Card */}
								<div className='flex items-start gap-3'>
									<div className='h-7 w-7 rounded-lg bg-[#eeeffc] text-[#5e6ad2] dark:bg-indigo-500/20 dark:text-indigo-300 flex items-center justify-center shrink-0 mt-0.5'>
										<Sparkles className='h-3.5 w-3.5' />
									</div>
									<div className='flex-1 rounded-xl border border-border/80 bg-muted/20 p-4 space-y-3'>
										<div className='flex items-start justify-between gap-2'>
											<div>
												<div className='text-[10px] font-semibold uppercase tracking-wider text-muted-foreground'>
													{t("newDraft")}
												</div>
												<div className='text-xs font-bold text-foreground mt-0.5'>
													{t("draftTitle")}
												</div>
											</div>
											<Badge variant='outline' className='text-[10px] border-[#5e6ad2]/25 bg-[#eeeffc]/70 text-[#5e6ad2] dark:bg-indigo-500/15 dark:text-indigo-300'>
												{t("blocks")}
											</Badge>
										</div>

										{/* Proposed Checklist */}
										<div className='space-y-1.5 pt-1'>
											<div className='flex items-center justify-between p-2 rounded-lg bg-card border border-border/60'>
												<span className='font-medium text-foreground'>
													{t("task1")}
												</span>
												<span className='font-mono text-[10px] text-muted-foreground px-1.5 py-0.5 rounded bg-muted'>
													P0
												</span>
											</div>
											<div className='flex items-center justify-between p-2 rounded-lg bg-card border border-border/60'>
												<span className='font-medium text-foreground'>
													{t("task2")}
												</span>
												<span className='font-mono text-[10px] text-muted-foreground px-1.5 py-0.5 rounded bg-muted'>
													P0
												</span>
											</div>
											<div className='flex items-center justify-between p-2 rounded-lg bg-card border border-border/60'>
												<span className='font-medium text-foreground'>
													{t("task3")}
												</span>
												<span className='font-mono text-[10px] text-muted-foreground px-1.5 py-0.5 rounded bg-muted'>
													P1
												</span>
											</div>
											<div className='flex items-center justify-between p-2 rounded-lg bg-card border border-border/60'>
												<span className='font-medium text-foreground'>
													{t("task4")}
												</span>
												<span className='font-mono text-[10px] text-muted-foreground px-1.5 py-0.5 rounded bg-muted'>
													P2
												</span>
											</div>
										</div>

										{/* Action Footer */}
										<div className='pt-2 flex items-center gap-2.5'>
											<Button
												size='sm'
												onClick={() => setApplied(true)}
												className={`h-8 rounded-lg text-xs font-medium transition-all ${
													applied
														? "bg-emerald-600 text-white hover:bg-emerald-600"
														: "bg-primary text-primary-foreground hover:bg-primary/90"
												}`}
											>
												{applied ? (
													<>
														<Check className='mr-1.5 h-3.5 w-3.5' />
														{t("applied")}
													</>
												) : (
													t("apply")
												)}
											</Button>
											<span className='text-[11px] text-muted-foreground'>
												{t("applyNote")}
											</span>
										</div>
									</div>
								</div>
							</div>

							{/* Mock Composer */}
							<div className='flex items-center gap-2 rounded-xl border border-border/80 bg-background/80 p-1.5 px-3 shadow-2xs'>
								<input
									type='text'
									readOnly
									value={t("composer")}
									className='flex-1 bg-transparent text-xs text-muted-foreground outline-none cursor-default'
								/>
								<Button size='icon' className='h-7 w-7 rounded-full bg-primary text-primary-foreground shrink-0'>
									<Send className='h-3 w-3' />
								</Button>
							</div>
						</div>
					</div>

					{/* Right: Capabilities list & CTA (5 cols) */}
					<div className='lg:col-span-5 space-y-6'>
						<div className='space-y-4'>
							<h3 className='text-2xl font-bold tracking-tight text-foreground'>
								{t("sideTitle")}
							</h3>
							<p className='text-sm text-muted-foreground leading-relaxed'>
								{t("sideDescription")}
							</p>
						</div>

						<div className='space-y-3.5 pt-2'>
							{AI_CAPABILITIES_LIST.map((cap) => {
								const Icon = cap.icon;
								return (
									<div key={cap.id} className='flex items-start gap-3'>
										<div className='h-7 w-7 rounded-lg border border-border bg-muted/50 text-foreground flex items-center justify-center shrink-0 mt-0.5'>
											<Icon className='h-3.5 w-3.5 text-[#5e6ad2]' />
										</div>
										<div>
											<div className='text-xs font-semibold text-foreground'>{t(`capabilities.${cap.id}.title`)}</div>
											<div className='text-[11px] text-muted-foreground leading-normal mt-0.5'>
												{t(`capabilities.${cap.id}.description`)}
											</div>
										</div>
									</div>
								);
							})}
						</div>

						<div className='pt-3'>
							<Link href='/ai'>
								<Button variant='outline' className='rounded-lg font-medium group'>
									{t("explore")}
									<ArrowRight className='ml-2 h-4 w-4 transition-transform group-hover:translate-x-1' />
								</Button>
							</Link>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}

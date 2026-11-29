import { useTranslations } from "next-intl";
import {
	ArrowRight,
	Check,
	Database,
	FileText,
	Shield,
	Sparkles,
	Users,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";

export function FeatureShowcases() {
	const t = useTranslations("landing.showcases");
	return (
		<section className='py-12 sm:py-20 space-y-24 sm:space-y-36'>
			{/* SHOWCASE 1: Pages & Notes (Text Left | UI Right) */}
			<div id='showcase-pages' className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8'>
				<div className='grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center'>
					{/* Text Column */}
					<div className='space-y-6'>
						<div className='inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-2xs'>
							<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
							{t("pages.eyebrow")}
						</div>

						<h3 className='text-3xl sm:text-4xl font-bold tracking-tight text-foreground leading-tight'>
							{t("pages.title")}
						</h3>

						<p className='text-base sm:text-lg text-muted-foreground leading-relaxed'>
							{t("pages.description")}
						</p>

						<div className='grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm'>
							<div className='flex items-start gap-2.5'>
								<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
									<Check className='h-3 w-3' />
								</div>
								<span className='text-foreground font-medium'>{t("pages.point1")}</span>
							</div>
							<div className='flex items-start gap-2.5'>
								<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
									<Check className='h-3 w-3' />
								</div>
								<span className='text-foreground font-medium'>{t("pages.point2")}</span>
							</div>
							<div className='flex items-start gap-2.5'>
								<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
									<Check className='h-3 w-3' />
								</div>
								<span className='text-foreground font-medium'>{t("pages.point3")}</span>
							</div>
							<div className='flex items-start gap-2.5'>
								<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
									<Check className='h-3 w-3' />
								</div>
								<span className='text-foreground font-medium'>{t("pages.point4")}</span>
							</div>
						</div>

						<div className='pt-2'>
							<Link href='/features#pages-notes'>
								<Button variant='outline' className='rounded-lg group'>
									{t("pages.explore")}
									<ArrowRight className='ml-2 h-4 w-4 transition-transform group-hover:translate-x-1' />
								</Button>
							</Link>
						</div>
					</div>

					{/* UI Preview Column (Double-bezel frame) */}
					<div className='rounded-2xl border border-border/80 bg-muted/35 p-2 shadow-xs'>
						<div className='relative rounded-xl border border-border/80 bg-card p-6 shadow-2xs overflow-hidden'>
							<div className='flex items-center justify-between pb-4 border-b border-border/60 text-xs text-muted-foreground'>
								<div className='flex items-center gap-2'>
									<FileText className='h-4 w-4 text-muted-foreground' />
									<span className='font-semibold text-foreground'>{t("pages.mockTitle")}</span>
								</div>
								<Badge variant='outline' className='text-[10px] border-border bg-muted/50 text-foreground gap-1.5'>
									<span className='h-1.5 w-1.5 rounded-full bg-emerald-500' />
									{t("pages.mockLive")}
								</Badge>
							</div>

							<div className='mt-5 space-y-4 text-sm'>
								<div className='font-bold text-foreground text-lg tracking-tight'>
									{t("pages.mockHeading")}
								</div>

								<p className='text-xs text-muted-foreground leading-relaxed'>
									{t("pages.mockText")}
								</p>

								{/* Callout box */}
								<div className='rounded-xl border border-border bg-muted/30 p-3.5 flex items-start gap-3 text-xs'>
									<Sparkles className='h-4 w-4 text-[#5e6ad2] shrink-0 mt-0.5' />
									<div>
										<span className='font-semibold text-foreground'>{t("pages.mockDecision")}</span> {t("pages.mockDecisionText")}
									</div>
								</div>

								{/* Checklist items */}
								<div className='space-y-2 pt-1'>
									<div className='flex items-center gap-2.5 text-xs text-foreground'>
										<div className='h-4 w-4 rounded bg-[#5e6ad2] text-white flex items-center justify-center'>
											<Check className='h-3 w-3' />
										</div>
										<span className='line-through text-muted-foreground'>
											{t("pages.mockTask1")}
										</span>
									</div>
									<div className='flex items-center gap-2.5 text-xs text-foreground'>
										<div className='h-4 w-4 rounded bg-[#5e6ad2] text-white flex items-center justify-center'>
											<Check className='h-3 w-3' />
										</div>
										<span className='line-through text-muted-foreground'>
											{t("pages.mockTask2")}
										</span>
									</div>
									<div className='flex items-center gap-2.5 text-xs text-foreground'>
										<div className='h-4 w-4 rounded border border-border bg-card flex items-center justify-center' />
										<span>{t("pages.mockTask3")}</span>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>

			{/* SHOWCASE 2: Database & Views (UI Left | Text Right) */}
			<div id='showcase-database' className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8'>
				<div className='grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center'>
					{/* UI Preview Column (Left - Double-bezel frame) */}
					<div className='order-2 lg:order-1 rounded-2xl border border-border/80 bg-muted/35 p-2 shadow-xs'>
						<div className='relative rounded-xl border border-border/80 bg-card p-6 shadow-2xs overflow-hidden'>
							{/* Table Header controls */}
							<div className='flex items-center justify-between pb-3.5 border-b border-border/60 text-xs'>
								<div className='flex items-center gap-1 rounded-lg border border-border/60 p-0.5 bg-muted/40'>
									<span className='px-2 py-0.5 rounded bg-background font-semibold text-foreground shadow-xs'>
										{t("database.mockAll")}
									</span>
									<span className='px-2 py-0.5 rounded text-muted-foreground'>{t("database.mockByPriority")}</span>
									<span className='px-2 py-0.5 rounded text-muted-foreground'>{t("database.mockCalendar")}</span>
								</div>
								<span className='text-[11px] text-muted-foreground font-mono'>{t("database.mockCount")}</span>
							</div>

							{/* Table rows */}
							<div className='mt-4 overflow-x-auto'>
								<table className='w-full text-xs text-left border-collapse'>
									<thead>
										<tr className='text-muted-foreground font-semibold border-b border-border/50'>
											<th className='py-2 px-2'>{t("database.mockName")}</th>
											<th className='py-2 px-2'>{t("database.mockStatus")}</th>
											<th className='py-2 px-2'>{t("database.mockOwner")}</th>
											<th className='py-2 px-2'>{t("database.mockPriority")}</th>
										</tr>
									</thead>
									<tbody className='divide-y divide-border/40 text-foreground'>
										<tr>
											<td className='py-2.5 px-2 font-medium'>{t("database.mockRow1")}</td>
											<td className='py-2.5 px-2'>
												<Badge variant='outline' className='text-[9px] bg-[#eeeffc]/70 text-[#5e6ad2] dark:bg-indigo-500/15 dark:text-indigo-300 border-[#5e6ad2]/20'>
													{t("database.mockInProgress")}
												</Badge>
											</td>
											<td className='py-2.5 px-2 text-muted-foreground'>Alex V.</td>
											<td className='py-2.5 px-2 text-foreground font-medium'>{t("database.mockHigh")}</td>
										</tr>
										<tr>
											<td className='py-2.5 px-2 font-medium'>{t("database.mockRow2")}</td>
											<td className='py-2.5 px-2'>
												<Badge variant='outline' className='text-[9px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'>
													{t("database.mockCompleted")}
												</Badge>
											</td>
											<td className='py-2.5 px-2 text-muted-foreground'>Nam N.</td>
											<td className='py-2.5 px-2 text-muted-foreground font-medium'>{t("database.mockNormal")}</td>
										</tr>
										<tr>
											<td className='py-2.5 px-2 font-medium'>{t("database.mockRow3")}</td>
											<td className='py-2.5 px-2'>
												<Badge variant='outline' className='text-[9px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'>
													{t("database.mockReview")}
												</Badge>
											</td>
											<td className='py-2.5 px-2 text-muted-foreground'>Sara K.</td>
											<td className='py-2.5 px-2 text-foreground font-medium'>{t("database.mockUrgent")}</td>
										</tr>
									</tbody>
								</table>
							</div>
						</div>
					</div>

					{/* Text Column (Right) */}
					<div className='order-1 lg:order-2 space-y-6'>
						<div className='inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-2xs'>
							<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
							{t("database.eyebrow")}
						</div>

						<h3 className='text-3xl sm:text-4xl font-bold tracking-tight text-foreground leading-tight'>
							{t("database.title")}
						</h3>

						<p className='text-base sm:text-lg text-muted-foreground leading-relaxed'>
							{t("database.description")}
						</p>

						<div className='grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm'>
							<div className='flex items-start gap-2.5'>
								<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
									<Check className='h-3 w-3' />
								</div>
								<span className='text-foreground font-medium'>{t("database.point1")}</span>
							</div>
							<div className='flex items-start gap-2.5'>
								<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
									<Check className='h-3 w-3' />
								</div>
								<span className='text-foreground font-medium'>{t("database.point2")}</span>
							</div>
							<div className='flex items-start gap-2.5'>
								<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
									<Check className='h-3 w-3' />
								</div>
								<span className='text-foreground font-medium'>{t("database.point3")}</span>
							</div>
							<div className='flex items-start gap-2.5'>
								<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
									<Check className='h-3 w-3' />
								</div>
								<span className='text-foreground font-medium'>{t("database.point4")}</span>
							</div>
						</div>

						<div className='pt-2'>
							<Link href='/features#database-views'>
								<Button variant='outline' className='rounded-lg group'>
									{t("database.explore")}
									<ArrowRight className='ml-2 h-4 w-4 transition-transform group-hover:translate-x-1' />
								</Button>
							</Link>
						</div>
					</div>
				</div>
			</div>

			{/* SHOWCASE 3: Team Collaboration & Permissions (Text Left | UI Right) */}
			<div id='showcase-collaboration' className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8'>
				<div className='grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center'>
					{/* Text Column */}
					<div className='space-y-6'>
						<div className='inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-2xs'>
							<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
							{t("team.eyebrow")}
						</div>

						<h3 className='text-3xl sm:text-4xl font-bold tracking-tight text-foreground leading-tight'>
							{t("team.title")}
						</h3>

						<p className='text-base sm:text-lg text-muted-foreground leading-relaxed'>
							{t("team.description")}
						</p>

						<div className='grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm'>
							<div className='flex items-start gap-2.5'>
								<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
									<Check className='h-3 w-3' />
								</div>
								<span className='text-foreground font-medium'>{t("team.point1")}</span>
							</div>
							<div className='flex items-start gap-2.5'>
								<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
									<Check className='h-3 w-3' />
								</div>
								<span className='text-foreground font-medium'>{t("team.point2")}</span>
							</div>
							<div className='flex items-start gap-2.5'>
								<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
									<Check className='h-3 w-3' />
								</div>
								<span className='text-foreground font-medium'>{t("team.point3")}</span>
							</div>
							<div className='flex items-start gap-2.5'>
								<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
									<Check className='h-3 w-3' />
								</div>
								<span className='text-foreground font-medium'>{t("team.point4")}</span>
							</div>
						</div>

						<div className='pt-2'>
							<Link href='/features#team-collaboration'>
								<Button variant='outline' className='rounded-lg group'>
									{t("team.explore")}
									<ArrowRight className='ml-2 h-4 w-4 transition-transform group-hover:translate-x-1' />
								</Button>
							</Link>
						</div>
					</div>

					{/* UI Preview Column (Double-bezel frame) */}
					<div className='rounded-2xl border border-border/80 bg-muted/35 p-2 shadow-xs'>
						<div className='relative rounded-xl border border-border/80 bg-card p-6 shadow-2xs overflow-hidden'>
							<div className='flex items-center justify-between pb-4 border-b border-border/60 text-xs'>
								<div className='flex items-center gap-2 font-semibold text-foreground'>
									<Shield className='h-4 w-4 text-muted-foreground' />
									{t("team.mockTitle")}
								</div>
								<Badge variant='outline' className='text-[10px] border-border bg-muted/50 text-muted-foreground'>
									{t("team.mockCount")}
								</Badge>
							</div>

							{/* Member list */}
							<div className='mt-4 space-y-3'>
								<div className='flex items-center justify-between p-2.5 rounded-xl border border-border/60 bg-muted/20 text-xs'>
									<div className='flex items-center gap-2.5'>
										<div className='h-8 w-8 rounded-full bg-[#eeeffc] text-[#5e6ad2] dark:bg-indigo-500/20 dark:text-indigo-300 font-bold flex items-center justify-center text-xs border border-[#5e6ad2]/25'>
											AD
										</div>
										<div>
											<div className='font-semibold text-foreground'>Alex Doe</div>
											<div className='text-[10px] text-muted-foreground'>alex@taskmanly.app</div>
										</div>
									</div>
									<Badge className='bg-[#5e6ad2] text-white text-[10px] hover:bg-[#5e6ad2]'>{t("team.mockOwner")}</Badge>
								</div>

								<div className='flex items-center justify-between p-2.5 rounded-xl border border-border/60 bg-muted/20 text-xs'>
									<div className='flex items-center gap-2.5'>
										<div className='h-8 w-8 rounded-full bg-secondary text-foreground font-bold flex items-center justify-center text-xs border border-border'>
											SK
										</div>
										<div>
											<div className='font-semibold text-foreground'>Sarah Kim</div>
											<div className='text-[10px] text-muted-foreground'>sarah@taskmanly.app</div>
										</div>
									</div>
									<Badge variant='secondary' className='text-[10px]'>
										{t("team.mockMember")}
									</Badge>
								</div>

								<div className='flex items-center justify-between p-2.5 rounded-xl border border-border/60 bg-muted/20 text-xs'>
									<div className='flex items-center gap-2.5'>
										<div className='h-8 w-8 rounded-full bg-muted text-muted-foreground font-bold flex items-center justify-center text-xs border border-border'>
											NL
										</div>
										<div>
											<div className='font-semibold text-foreground'>Nam Le</div>
											<div className='text-[10px] text-muted-foreground'>nam@taskmanly.app</div>
										</div>
									</div>
									<Badge variant='outline' className='text-[10px]'>
										{t("team.mockGuest")}
									</Badge>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}

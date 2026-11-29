import { useTranslations } from "next-intl";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import {
	Check,
	CheckCircle2,
	Database,
	ExternalLink,
	FileText,
	Globe,
	LayoutTemplate,
	Sparkles,
	Users,
} from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { CtaSection } from "@/widgets/landing/ui/cta-section";
import TemplatePreview from "@/widgets/landing/templates/ui/template-preview";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.landingFeatures");
	return { title: t("title"), description: t("description") };
}

export default function FeaturesPage() {
	const t = useTranslations("landing.features");
	return (
		<div className='relative overflow-hidden py-12 sm:py-20 space-y-24 sm:space-y-32'>
			{/* Subtle architectural grid backdrop in hero */}
			<div
				aria-hidden='true'
				className='pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[linear-gradient(to_right,currentColor_1px,transparent_1px),linear-gradient(to_bottom,currentColor_1px,transparent_1px)] bg-[size:32px_32px] text-foreground opacity-[0.035] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,#000_70%,transparent_100%)]'
			/>

			{/* Page Hero */}
			<section className='mx-auto max-w-4xl px-4 sm:px-6 text-center space-y-6'>
				<div className='inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs'>
					<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
					<span>{t("eyebrow")}</span>
				</div>

				<h1 className='text-4xl sm:text-6xl font-bold tracking-tight text-foreground leading-[1.08]'>
					{t("title")}{" "}
					<span className='text-muted-foreground font-semibold'>
						{t("titleMuted")}
					</span>
				</h1>

				<p className='text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed'>
					{t("description")}
				</p>

				{/* Quick jump anchor bar */}
				<div className='flex flex-wrap items-center justify-center gap-2 pt-3'>
					{[
						{ label: t("pages.title"), href: "#pages-notes" },
						{ label: t("nav.databases"), href: "#database-views" },
						{ label: t("nav.teamspaces"), href: "#team-collaboration" },
						{ label: t("nav.templates"), href: "#templates" },
						{ label: t("nav.publishing"), href: "#publish-to-web" },
						{ label: t("nav.ai"), href: "#ai-assistant" },
					].map((item) => (
						<a
							key={item.label}
							href={item.href}
							className='inline-flex items-center gap-1.5 text-xs px-3.5 py-1.5 rounded-lg border border-border/80 bg-card hover:border-foreground/25 hover:bg-muted/50 font-medium text-muted-foreground hover:text-foreground transition-colors shadow-2xs'
						>
							<span className='h-1 w-1 rounded-full bg-[#5e6ad2]/70' />
							{item.label}
						</a>
					))}
				</div>
			</section>

			{/* 1. Pages & Notes (Text Left | UI Right) */}
			<section id='pages-notes' className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 scroll-mt-24'>
				<div className='grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center'>
					<div className='space-y-6'>
						<div className='flex items-center gap-2.5'>
							<div className='h-9 w-9 rounded-lg border border-border bg-muted/50 text-foreground flex items-center justify-center'>
								<FileText className='h-4 w-4' />
							</div>
							<span className='inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground'>
								<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
								{t("pages.badge")}
							</span>
						</div>

						<h2 className='text-3xl sm:text-4xl font-bold tracking-tight text-foreground'>
							{t("pages.title")}
						</h2>

						<p className='text-base text-muted-foreground leading-relaxed'>
							{t("pages.description")}
						</p>

						<div className='space-y-3 pt-2 text-sm'>
							{[
								t("pages.point1"),
								t("pages.point2"),
								t("pages.point3"),
								t("pages.point4"),
							].map((cap) => (
								<div key={cap} className='flex items-start gap-2.5'>
									<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
										<Check className='h-3 w-3' />
									</div>
									<span className='text-foreground font-medium'>{cap}</span>
								</div>
							))}
						</div>

						<div className='pt-2'>
							<Link href='/sign-up'>
								<Button className='rounded-lg bg-foreground text-background hover:bg-foreground/90 font-medium'>
									{t("pages.cta")}
								</Button>
							</Link>
						</div>
					</div>

					{/* Double-Bezel Mockup */}
					<div className='rounded-2xl border border-border/80 bg-muted/35 p-2'>
						<div className='rounded-xl border border-border/80 bg-card p-6 shadow-2xs'>
							<div className='flex items-center justify-between pb-4 border-b border-border/60 text-xs text-muted-foreground'>
								<div className='flex items-center gap-2'>
									<FileText className='h-4 w-4 text-muted-foreground' />
									<span className='font-semibold text-foreground'>{t("pages.mock.path")}</span>
								</div>
								<span className='rounded border border-border bg-muted/50 px-2 py-0.5 font-mono text-[10px] text-muted-foreground'>
									{t("pages.mock.version")}
								</span>
							</div>
							<div className='mt-5 space-y-3.5 text-xs'>
								<div className='font-bold text-foreground text-base tracking-tight'>
									{t("pages.mock.title")}
								</div>
								<p className='text-muted-foreground leading-relaxed'>
									{t("pages.mock.description")}
								</p>
								<div className='rounded-lg bg-muted/50 p-3 font-mono text-[11px] text-foreground border border-border/70'>
									<code>POST /api/v1/payments/verify-signature</code>
								</div>
								<div className='space-y-2 pt-1'>
									<div className='flex items-center gap-2 text-foreground font-medium'>
										<CheckCircle2 className='h-4 w-4 text-[#5e6ad2]' />
										<span>{t("pages.mock.task1")}</span>
									</div>
									<div className='flex items-center gap-2 text-foreground font-medium'>
										<CheckCircle2 className='h-4 w-4 text-[#5e6ad2]' />
										<span>{t("pages.mock.task2")}</span>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			</section>

			{/* 2. Database & Views (UI Left | Text Right) */}
			<section id='database-views' className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 scroll-mt-24'>
				<div className='grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center'>
					{/* Double-Bezel Mockup */}
					<div className='order-2 lg:order-1 rounded-2xl border border-border/80 bg-muted/35 p-2'>
						<div className='rounded-xl border border-border/80 bg-card p-6 shadow-2xs'>
							<div className='flex items-center justify-between pb-3.5 border-b border-border/60 text-xs'>
								<div className='flex items-center gap-2 font-semibold text-foreground'>
									<Database className='h-4 w-4 text-muted-foreground' />
									{t("database.mock.title")}
								</div>
								<Badge variant='outline' className='text-[10px] font-mono'>{t("database.mock.views")}</Badge>
							</div>

							<div className='mt-4 overflow-x-auto text-xs'>
								<table className='w-full text-left border-collapse'>
									<thead>
										<tr className='text-muted-foreground border-b border-border/60 text-[11px]'>
											<th className='py-2 px-1 font-medium'>{t("database.mock.feature")}</th>
											<th className='py-2 px-1 font-medium'>{t("database.mock.status")}</th>
											<th className='py-2 px-1 font-medium'>{t("database.mock.owner")}</th>
											<th className='py-2 px-1 font-medium'>{t("database.mock.priority")}</th>
										</tr>
									</thead>
									<tbody className='divide-y divide-border/40 text-foreground'>
										<tr>
											<td className='py-2.5 px-1 font-medium'>{t("database.mock.row1")}</td>
											<td className='py-2.5 px-1'>
												<span className='inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'>
													<span className='h-1.5 w-1.5 rounded-full bg-emerald-500' />
													{t("database.mock.done")}
												</span>
											</td>
											<td className='py-2.5 px-1 text-muted-foreground'>Alex</td>
											<td className='py-2.5 px-1 text-muted-foreground font-medium'>{t("database.mock.high")}</td>
										</tr>
										<tr>
											<td className='py-2.5 px-1 font-medium'>{t("database.mock.row2")}</td>
											<td className='py-2.5 px-1'>
												<span className='inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium bg-[#eeeffc] text-[#434cb8] dark:bg-indigo-500/15 dark:text-indigo-300'>
													<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
													{t("database.mock.active")}
												</span>
											</td>
											<td className='py-2.5 px-1 text-muted-foreground'>Nam</td>
											<td className='py-2.5 px-1 text-muted-foreground font-medium'>{t("database.mock.normal")}</td>
										</tr>
										<tr>
											<td className='py-2.5 px-1 font-medium'>{t("database.mock.row3")}</td>
											<td className='py-2.5 px-1'>
												<span className='inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300'>
													<span className='h-1.5 w-1.5 rounded-full bg-amber-500' />
													{t("database.mock.review")}
												</span>
											</td>
											<td className='py-2.5 px-1 text-muted-foreground'>Sara</td>
											<td className='py-2.5 px-1 text-muted-foreground font-medium'>{t("database.mock.urgent")}</td>
										</tr>
									</tbody>
								</table>
							</div>
						</div>
					</div>

					{/* Text */}
					<div className='order-1 lg:order-2 space-y-6'>
						<div className='flex items-center gap-2.5'>
							<div className='h-9 w-9 rounded-lg border border-border bg-muted/50 text-foreground flex items-center justify-center'>
								<Database className='h-4 w-4' />
							</div>
							<span className='inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground'>
								<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
								{t("database.badge")}
							</span>
						</div>

						<h2 className='text-3xl sm:text-4xl font-bold tracking-tight text-foreground'>
							{t("database.title")}
						</h2>

						<p className='text-base text-muted-foreground leading-relaxed'>
							{t("database.description")}
						</p>

						<div className='space-y-3 pt-2 text-sm'>
							{[
								t("database.point1"),
								t("database.point2"),
								t("database.point3"),
								t("database.point4"),
							].map((cap) => (
								<div key={cap} className='flex items-start gap-2.5'>
									<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
										<Check className='h-3 w-3' />
									</div>
									<span className='text-foreground font-medium'>{cap}</span>
								</div>
							))}
						</div>

						<div className='pt-2'>
							<Link href='/sign-up'>
								<Button className='rounded-lg bg-foreground text-background hover:bg-foreground/90 font-medium'>
									{t("database.cta")}
								</Button>
							</Link>
						</div>
					</div>
				</div>
			</section>

			{/* 3. Team Collaboration & Permissions (Text Left | UI Right) */}
			<section id='team-collaboration' className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 scroll-mt-24'>
				<div className='grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center'>
					<div className='space-y-6'>
						<div className='flex items-center gap-2.5'>
							<div className='h-9 w-9 rounded-lg border border-border bg-muted/50 text-foreground flex items-center justify-center'>
								<Users className='h-4 w-4' />
							</div>
							<span className='inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground'>
								<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
								{t("team.badge")}
							</span>
						</div>

						<h2 className='text-3xl sm:text-4xl font-bold tracking-tight text-foreground'>
							{t("team.title")}
						</h2>

						<p className='text-base text-muted-foreground leading-relaxed'>
							{t("team.description")}
						</p>

						<div className='space-y-3 pt-2 text-sm'>
							{[
								t("team.point1"),
								t("team.point2"),
								t("team.point3"),
								t("team.point4"),
							].map((cap) => (
								<div key={cap} className='flex items-start gap-2.5'>
									<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
										<Check className='h-3 w-3' />
									</div>
									<span className='text-foreground font-medium'>{cap}</span>
								</div>
							))}
						</div>

						<div className='pt-2'>
							<Link href='/sign-up'>
								<Button className='rounded-lg bg-foreground text-background hover:bg-foreground/90 font-medium'>
									{t("team.cta")}
								</Button>
							</Link>
						</div>
					</div>

					{/* Double-Bezel Mockup */}
					<div className='rounded-2xl border border-border/80 bg-muted/35 p-2'>
						<div className='rounded-xl border border-border/80 bg-card p-6 shadow-2xs'>
							<div className='flex items-center justify-between pb-3.5 border-b border-border/60 text-xs'>
								<span className='font-bold text-foreground'>{t("team.mock.title")}</span>
								<Badge variant='outline' className='text-[10px]'>{t("team.mock.people")}</Badge>
							</div>
							<div className='mt-4 space-y-2.5 text-xs'>
								<div className='flex items-center justify-between p-3 rounded-lg border border-border/70 bg-muted/20'>
									<div>
										<div className='font-semibold text-foreground'>{t("team.mock.owner")}</div>
										<div className='text-[11px] text-muted-foreground'>{t("team.mock.ownerDescription")}</div>
									</div>
									<span className='rounded border border-[#5e6ad2]/25 bg-[#eeeffc] px-2 py-0.5 text-[10px] font-semibold text-[#434cb8] dark:bg-indigo-500/15 dark:text-indigo-300'>
										{t("team.mock.owner")}
									</span>
								</div>
								<div className='flex items-center justify-between p-3 rounded-lg border border-border/70 bg-muted/20'>
									<div>
										<div className='font-semibold text-foreground'>{t("team.mock.member")}</div>
										<div className='text-[11px] text-muted-foreground'>{t("team.mock.memberDescription")}</div>
									</div>
									<span className='rounded border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-foreground'>
										{t("team.mock.member")}
									</span>
								</div>
								<div className='flex items-center justify-between p-3 rounded-lg border border-border/70 bg-muted/20'>
									<div>
										<div className='font-semibold text-foreground'>{t("team.mock.guest")}</div>
										<div className='text-[11px] text-muted-foreground'>{t("team.mock.guestDescription")}</div>
									</div>
									<span className='rounded border border-border bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground'>
										{t("team.mock.guest")}
									</span>
								</div>
							</div>
						</div>
					</div>
				</div>
			</section>

			{/* 4. Starter Templates (UI Left | Text Right) */}
			<section id='templates' className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 scroll-mt-24'>
				<div className='grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center'>
					{/* Double-Bezel Mockup */}
					<div className='order-2 lg:order-1 rounded-2xl border border-border/80 bg-muted/35 p-2'>
						<div className='rounded-xl border border-border/80 bg-card p-5 shadow-2xs'>
							<div className='h-48 w-full rounded-lg overflow-hidden border border-border/60 bg-muted/30 mb-3.5'>
								<TemplatePreview variant='checklist' />
							</div>
							<div className='flex items-center justify-between gap-4 pt-1'>
								<div>
									<div className='text-xs font-bold text-foreground'>{t("templates.mock.title")}</div>
									<div className='text-[11px] text-muted-foreground mt-0.5'>{t("templates.mock.description")}</div>
								</div>
								<Link href='/templates/tpl-company-wiki'>
									<Button size='sm' variant='outline' className='h-8 text-xs font-medium shrink-0'>
										{t("templates.mock.preview")}
									</Button>
								</Link>
							</div>
						</div>
					</div>

					{/* Text */}
					<div className='order-1 lg:order-2 space-y-6'>
						<div className='flex items-center gap-2.5'>
							<div className='h-9 w-9 rounded-lg border border-border bg-muted/50 text-foreground flex items-center justify-center'>
								<LayoutTemplate className='h-4 w-4' />
							</div>
							<span className='inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground'>
								<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
								{t("nav.templates")}
							</span>
						</div>

						<h2 className='text-3xl sm:text-4xl font-bold tracking-tight text-foreground'>
							{t("templates.title")}
						</h2>

						<p className='text-base text-muted-foreground leading-relaxed'>
							{t("templates.description")}
						</p>

						<div className='space-y-3 pt-2 text-sm'>
							{[
								t("templates.point1"),
								t("templates.point2"),
								t("templates.point3"),
								t("templates.point4"),
							].map((cap) => (
								<div key={cap} className='flex items-start gap-2.5'>
									<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
										<Check className='h-3 w-3' />
									</div>
									<span className='text-foreground font-medium'>{cap}</span>
								</div>
							))}
						</div>

						<div className='pt-2'>
							<Link href='/templates'>
								<Button className='rounded-lg bg-foreground text-background hover:bg-foreground/90 font-medium'>
									{t("templates.cta")}
								</Button>
							</Link>
						</div>
					</div>
				</div>
			</section>

			{/* 5. Publish to Web (Text Left | UI Right) */}
			<section id='publish-to-web' className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 scroll-mt-24'>
				<div className='grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center'>
					<div className='space-y-6'>
						<div className='flex items-center gap-2.5'>
							<div className='h-9 w-9 rounded-lg border border-border bg-muted/50 text-foreground flex items-center justify-center'>
								<Globe className='h-4 w-4' />
							</div>
							<span className='inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground'>
								<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
								{t("nav.publishing")}
							</span>
						</div>

						<h2 className='text-3xl sm:text-4xl font-bold tracking-tight text-foreground'>
							{t("publish.title")}
						</h2>

						<p className='text-base text-muted-foreground leading-relaxed'>
							{t("publish.description")}
						</p>

						<div className='space-y-3 pt-2 text-sm'>
							{[
								t("publish.point1"),
								t("publish.point2"),
								t("publish.point3"),
								t("publish.point4"),
							].map((cap) => (
								<div key={cap} className='flex items-start gap-2.5'>
									<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
										<Check className='h-3 w-3' />
									</div>
									<span className='text-foreground font-medium'>{cap}</span>
								</div>
							))}
						</div>

						<div className='pt-2'>
							<Link href='/publish'>
								<Button className='rounded-lg bg-foreground text-background hover:bg-foreground/90 font-medium'>
									{t("publish.cta")}
								</Button>
							</Link>
						</div>
					</div>

					{/* Double-Bezel Mockup */}
					<div className='rounded-2xl border border-border/80 bg-muted/35 p-2'>
						<div className='rounded-xl border border-border/80 bg-card p-6 shadow-2xs'>
							<div className='flex items-center justify-between pb-3.5 border-b border-border/60 text-xs'>
								<span className='font-bold text-foreground'>{t("publish.mock.title")}</span>
								<span className='inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[10px] font-medium text-foreground'>
									<span className='h-1.5 w-1.5 rounded-full bg-emerald-500' />
									{t("publish.mock.online")}
								</span>
							</div>
							<div className='mt-4 space-y-3 text-xs'>
								<div className='p-2.5 rounded-lg border border-border/70 bg-muted/30 font-mono text-[11px] text-foreground flex items-center justify-between'>
									<span>https://acme-docs.taskmanly.app</span>
									<ExternalLink className='h-3 w-3 text-muted-foreground' />
								</div>
								<div className='p-3.5 rounded-lg border border-border/80 bg-background space-y-1.5'>
									<div className='font-bold text-foreground text-sm'>{t("publish.mock.page")}</div>
									<div className='text-muted-foreground text-[11px]'>{t("publish.mock.description")}</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			</section>

			{/* 6. AI Assistant (UI Left | Text Right) */}
			<section id='ai-assistant' className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 scroll-mt-24'>
				<div className='grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center'>
					{/* Double-Bezel Mockup */}
					<div className='order-2 lg:order-1 rounded-2xl border border-border/80 bg-muted/35 p-2'>
						<div className='rounded-xl border border-border/80 bg-card p-6 shadow-2xs'>
							<div className='flex items-center justify-between pb-3.5 border-b border-border/60 text-xs'>
								<div className='flex items-center gap-2'>
									<div className='flex h-6 w-6 items-center justify-center rounded-md bg-[#eeeffc] text-[#5e6ad2] dark:bg-indigo-500/20 dark:text-indigo-300'>
										<Sparkles className='h-3.5 w-3.5' />
									</div>
									<span className='font-bold text-foreground'>Taskmanly AI</span>
								</div>
								<Badge variant='outline' className='text-[10px] text-muted-foreground border-border'>Copilot</Badge>
							</div>
							<div className='mt-4 space-y-3 text-xs'>
								<div className='p-2.5 rounded-xl rounded-tr-none bg-muted border border-border/60 text-foreground text-[11px] ml-auto max-w-[85%] font-medium'>
									{t("ai.mock.prompt")}
								</div>
								<div className='p-3.5 rounded-xl rounded-tl-none bg-background border border-border/80 text-[11px] space-y-2 max-w-[92%]'>
									<div className='font-semibold text-foreground'>{t("ai.mock.result")}</div>
									<div className='flex items-center gap-2 text-muted-foreground'>
										<div className='h-4 w-4 rounded bg-[#eeeffc] text-[#5e6ad2] dark:bg-indigo-500/20 dark:text-indigo-300 flex items-center justify-center shrink-0'>
											<Check className='h-2.5 w-2.5' />
										</div>
										<span className='text-foreground'>{t("ai.mock.task1")}</span>
									</div>
									<div className='flex items-center gap-2 text-muted-foreground'>
										<div className='h-4 w-4 rounded bg-[#eeeffc] text-[#5e6ad2] dark:bg-indigo-500/20 dark:text-indigo-300 flex items-center justify-center shrink-0'>
											<Check className='h-2.5 w-2.5' />
										</div>
										<span className='text-foreground'>{t("ai.mock.task2")}</span>
									</div>
									<div className='flex items-center gap-2 text-muted-foreground'>
										<div className='h-4 w-4 rounded bg-[#eeeffc] text-[#5e6ad2] dark:bg-indigo-500/20 dark:text-indigo-300 flex items-center justify-center shrink-0'>
											<Check className='h-2.5 w-2.5' />
										</div>
										<span className='text-foreground'>{t("ai.mock.task3")}</span>
									</div>
								</div>
							</div>
						</div>
					</div>

					{/* Text */}
					<div className='order-1 lg:order-2 space-y-6'>
						<div className='flex items-center gap-2.5'>
							<div className='h-9 w-9 rounded-lg border border-border bg-muted/50 text-foreground flex items-center justify-center'>
								<Sparkles className='h-4 w-4' />
							</div>
							<span className='inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground'>
								<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
								{t("ai.badge")}
							</span>
						</div>

						<h2 className='text-3xl sm:text-4xl font-bold tracking-tight text-foreground'>
							{t("ai.title")}
						</h2>

						<p className='text-base text-muted-foreground leading-relaxed'>
							{t("ai.description")}
						</p>

						<div className='space-y-3 pt-2 text-sm'>
							{[
								t("ai.point1"),
								t("ai.point2"),
								t("ai.point3"),
								t("ai.point4"),
							].map((cap) => (
								<div key={cap} className='flex items-start gap-2.5'>
									<div className='h-5 w-5 rounded-md border border-border bg-muted/50 text-[#5e6ad2] flex items-center justify-center shrink-0 mt-0.5'>
										<Check className='h-3 w-3' />
									</div>
									<span className='text-foreground font-medium'>{cap}</span>
								</div>
							))}
						</div>

						<div className='pt-2'>
							<Link href='/ai'>
								<Button className='rounded-lg bg-foreground text-background hover:bg-foreground/90 font-medium'>
									{t("ai.cta")}
								</Button>
							</Link>
						</div>
					</div>
				</div>
			</section>

			{/* Final CTA */}
			<CtaSection />
		</div>
	);
}

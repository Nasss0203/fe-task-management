"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const faqIds = ["item-1", "item-2", "item-3", "item-4", "item-5", "item-6"];

function FaqCard({
	question,
	answer,
	open,
	onClick,
}: {
	question: string;
	answer: string;
	open: boolean;
	onClick: () => void;
}) {
	return (
		<div
			className={cn(
				"rounded-2xl border p-1.5 transition-all duration-200",
				open
					? "border-[#5e6ad2]/40 bg-[#eeeffc]/30 dark:bg-indigo-500/15"
					: "border-border/80 bg-muted/30 hover:border-foreground/20",
			)}
		>
			<div className='overflow-hidden rounded-xl border border-border/70 bg-card shadow-2xs'>
				<button
					type='button'
					onClick={onClick}
					className='flex w-full items-start justify-between gap-4 p-5 text-left'
				>
					<span className='text-sm font-semibold leading-relaxed text-foreground'>
						{question}
					</span>

					<ChevronDown
						className={cn(
							"mt-0.5 h-4 w-4 shrink-0 transition-transform duration-300 text-muted-foreground",
							open && "rotate-180 text-[#5e6ad2]",
						)}
					/>
				</button>

				<div
					className={cn(
						"overflow-hidden transition-all duration-300 ease-in-out",
						open ? "max-h-60 opacity-100" : "max-h-0 opacity-0",
					)}
				>
					<div className='border-t border-border/50 px-5 pb-5 pt-3.5'>
						<p className='text-xs leading-relaxed text-muted-foreground'>
							{answer}
						</p>
					</div>
				</div>
			</div>
		</div>
	);
}

export default function TemplatesFaqSection({
	headingLevel: Heading = "h2",
}: {
	headingLevel?: "h1" | "h2";
}) {
	const t = useTranslations("landing.faq");
	const [openId, setOpenId] = useState<string>("item-1");

	const toggleItem = (id: string) => {
		setOpenId((prev) => (prev === id ? "" : id));
	};

	const half = Math.ceil(faqIds.length / 2);
	const col1 = faqIds.slice(0, half);
	const col2 = faqIds.slice(half);

	return (
		<section className='py-14 md:py-20 border-t border-border/60'>
			<div className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8'>
				<div className='text-center max-w-xl mx-auto mb-12 sm:mb-14 space-y-3'>
					<div className='inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs'>
						<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
						<span>{t("eyebrow")}</span>
					</div>
					<Heading className='text-3xl sm:text-4xl font-bold tracking-tight text-foreground'>
						{t("title")}
					</Heading>
					<p className='text-sm text-muted-foreground'>
						{t("description")}
					</p>
				</div>

				<div className='grid gap-4 md:grid-cols-2 items-start'>
					<div className='space-y-4'>
						{col1.map((id) => (
							<FaqCard
								key={id}
								question={t(`items.${id}.question`)}
								answer={t(`items.${id}.answer`)}
								open={openId === id}
								onClick={() => toggleItem(id)}
							/>
						))}
					</div>

					<div className='space-y-4'>
						{col2.map((id) => (
							<FaqCard
								key={id}
								question={t(`items.${id}.question`)}
								answer={t(`items.${id}.answer`)}
								open={openId === id}
								onClick={() => toggleItem(id)}
							/>
						))}
					</div>
				</div>

				{/* Connected Workspace Callout (Double-Bezel Frame) */}
				<div className='mt-16 rounded-2xl border border-border/80 bg-muted/40 p-2'>
					<div className='rounded-xl border border-border/80 bg-card p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-8 text-center md:text-left shadow-2xs'>
						<div className='space-y-2 max-w-xl'>
							<div className='inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground'>
								<span className='h-1.5 w-1.5 rounded-full bg-[#5e6ad2]' />
								<span>{t("cta.eyebrow")}</span>
							</div>
							<h3 className='text-2xl font-bold tracking-tight text-foreground'>
								{t("cta.title")}
							</h3>
							<p className='text-xs sm:text-sm text-muted-foreground leading-relaxed'>
								{t("cta.description")}
							</p>
						</div>

						<div className='flex items-center gap-3 shrink-0'>
							<Link href='/sign-up'>
								<Button
									size='lg'
									className='h-10 rounded-lg bg-[#5e6ad2] hover:bg-[#4e5ac0] font-medium text-white px-5 border-none'
								>
									{t("cta.start")}
								</Button>
							</Link>
							<Link href='/features'>
								<Button
									size='lg'
									variant='outline'
									className='h-10 rounded-lg border-border/80 bg-background hover:bg-muted/60 px-5'
								>
									{t("cta.explore")}
								</Button>
							</Link>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}

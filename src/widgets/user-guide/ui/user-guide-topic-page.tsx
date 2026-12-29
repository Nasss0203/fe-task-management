"use client";

import { ArrowLeft, Footprints, Info } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import {
	GUIDE_TOPICS,
	type GuideTopic,
	type GuideTopicId,
	useGuideTourRequest,
} from "@/features/user-guide";
import { Button } from "@/shared/ui/button";

import { useGuideAccess } from "../model/use-guide-access";
import { GuideTopicIcon } from "./guide-topic-icon";
import { UserGuideShell } from "./user-guide-shell";

export function UserGuideTopicPage({ topicId }: { topicId: GuideTopicId }) {
	const t = useTranslations("userGuide");
	const { isLoading, isGuest, canRunTour } = useGuideAccess();
	const requestTour = useGuideTourRequest((state) => state.request);

	const topic: GuideTopic | undefined = GUIDE_TOPICS.find(
		(item) => item.id === topicId,
	);
	if (!topic) return null;

	const { stepCount, tourId, hasNotice } = topic;
	const related = GUIDE_TOPICS.filter(
		(item) => item.group === topic.group && item.id !== topicId,
	);

	return (
		<UserGuideShell isLoading={isLoading} isGuest={isGuest}>
			<header className='flex flex-col items-start gap-5'>
				<Link
					href='/dashboard/guide'
					className='inline-flex items-center gap-1.5 text-[13px] leading-5 text-muted-foreground hover:text-foreground'
				>
					<ArrowLeft aria-hidden='true' className='size-3.5' />
					{t("back")}
				</Link>
				<div className='flex items-center gap-4'>
					<GuideTopicIcon topicId={topicId} size='lg' />
					<div className='flex min-w-0 flex-col'>
						<h1 className='text-2xl font-semibold leading-8'>
							{t(`topics.${topicId}.title`)}
						</h1>
						<p className='text-sm leading-5 text-muted-foreground'>
							{t(`groups.${topic.group}`)} · {t("stepCount", { count: stepCount })}
						</p>
					</div>
				</div>
			</header>

			<div className='grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]'>
				<ol className='rounded-xl border bg-card p-5 sm:p-6'>
					{Array.from({ length: stepCount }, (_, index) => (
						<li
							key={index}
							className='relative flex gap-4 pb-6 text-[15px] leading-7 last:pb-0 before:absolute before:bottom-0 before:left-[13.5px] before:top-8 before:w-px before:bg-border last:before:hidden'
						>
							<span
								aria-hidden='true'
								className='flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-brand-indigo'
							>
								{index + 1}
							</span>
							<span className='min-w-0'>
								<GuideStepText
									text={t(`topics.${topicId}.steps.step${index + 1}` as never)}
								/>
							</span>
						</li>
					))}
				</ol>

				<aside className='flex flex-col gap-6'>
					{hasNotice && (
						<p className='flex gap-2.5 rounded-xl border bg-card p-5 text-sm leading-6 text-muted-foreground'>
							<Info aria-hidden='true' className='mt-1 size-4 shrink-0' />
							<span>
								{t.rich(`topics.${topicId as "askAi"}.notice`, {
									privacy: (chunks) => (
										<Link
											href='/privacy'
											className='text-foreground underline underline-offset-4'
										>
											{chunks}
										</Link>
									),
								})}
							</span>
						</p>
					)}
					{tourId && canRunTour(topic) && (
						<div className='flex flex-col gap-3 rounded-xl bg-accent-soft p-5'>
							<p className='text-sm leading-5'>{t("tourHint")}</p>
							<Button
								type='button'
								className='w-full'
								onClick={() => requestTour(tourId)}
							>
								<Footprints className='size-4' />
								{t("showMe")}
							</Button>
						</div>
					)}

					{related.length > 0 && (
						<nav aria-labelledby='guide-related' className='flex flex-col'>
							<h2
								id='guide-related'
								className='px-2 pb-1 text-[13px] font-medium leading-5 text-muted-foreground'
							>
								{t("related")}
							</h2>
							{related.map((item) => (
								<Link
									key={item.id}
									href={`/dashboard/guide/${item.id}`}
									className='rounded-md px-2 py-1.5 text-sm leading-5 hover:bg-muted'
								>
									{t(`topics.${item.id}.title`)}
								</Link>
							))}
						</nav>
					)}
				</aside>
			</div>
		</UserGuideShell>
	);
}

function GuideStepText({ text }: { text: string }) {
	return text.split(/"([^"]+)"/).map((part, index) =>
		index % 2 === 1 ? (
			<strong
				key={index}
				className='box-decoration-clone rounded-md border bg-muted px-1.5 py-0.5 text-[13.5px] font-medium'
			>
				{part}
			</strong>
		) : (
			part
		),
	);
}

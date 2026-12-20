"use client";

import { ChevronRight, Footprints, Search } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import {
	GUIDE_GROUPS,
	GUIDE_TOPICS,
	type GuideGroup,
} from "@/features/user-guide";
import { cn } from "@/shared/lib/utils";
import { Input } from "@/shared/ui/input";

import { useGuideAccess } from "../model/use-guide-access";
import { GuideTopicIcon } from "./guide-topic-icon";
import { UserGuideShell } from "./user-guide-shell";

const GROUP_LAYOUT: Partial<
	Record<GuideGroup, { section: string; list: string }>
> = {
	start: { section: "lg:col-span-2", list: "sm:grid-cols-2" },
	ai: { section: "lg:col-span-1", list: "sm:grid-cols-2 lg:grid-cols-1" },
};

const DEFAULT_GROUP_LAYOUT = {
	section: "lg:col-span-3",
	list: "sm:grid-cols-2 lg:grid-cols-3",
};

export function UserGuidePage() {
	const t = useTranslations("userGuide");
	const { isLoading, isGuest, canRunTour } = useGuideAccess();
	const [query, setQuery] = useState("");

	const normalizedQuery = query.trim().toLocaleLowerCase();
	const matches = GUIDE_TOPICS.filter((topic) =>
		t(`topics.${topic.id}.title`).toLocaleLowerCase().includes(normalizedQuery),
	);

	return (
		<UserGuideShell isLoading={isLoading} isGuest={isGuest}>
			<header className='flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between'>
				<div className='flex flex-col gap-1'>
					<h1 className='text-2xl font-semibold leading-9'>{t("title")}</h1>
					<p className='text-sm leading-5 text-muted-foreground'>
						{t("description")}
					</p>
				</div>

				<div className='relative w-full sm:w-72'>
					<Search className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
					<Input
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder={t("search")}
						aria-label={t("search")}
						className='h-9 pl-9 text-sm'
					/>
				</div>
			</header>

			{matches.length === 0 && (
				<p className='py-8 text-center text-sm text-muted-foreground'>
					{t("empty")}
				</p>
			)}

			<div className='grid gap-x-3 gap-y-8 lg:grid-cols-3'>
				{GUIDE_GROUPS.map((group) => {
					const topics = matches.filter((topic) => topic.group === group);
					if (topics.length === 0) return null;
					const layout = GROUP_LAYOUT[group] ?? DEFAULT_GROUP_LAYOUT;

					return (
						<section
							key={group}
							aria-labelledby={`guide-group-${group}`}
							className={layout.section}
						>
							<h2
								id={`guide-group-${group}`}
								className='pb-3 text-base font-semibold leading-6'
							>
								{t(`groups.${group}`)}
							</h2>
							<ul className={cn("grid gap-3", layout.list)}>
								{topics.map((topic) => (
									<li key={topic.id}>
										<Link
											href={`/dashboard/guide/${topic.id}`}
											className='group flex h-full items-start gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-input hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring'
										>
											<GuideTopicIcon topicId={topic.id} />
											<span className='flex min-w-0 flex-1 flex-col gap-1'>
												<span className='text-sm font-medium leading-5'>
													{t(`topics.${topic.id}.title`)}
												</span>
												<span className='flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] leading-5 text-muted-foreground'>
													{t("stepCount", { count: topic.stepCount })}
													{canRunTour(topic) && (
														<span className='inline-flex items-center gap-1 text-brand-indigo'>
															<Footprints aria-hidden='true' className='size-3' />
															{t("hasTour")}
														</span>
													)}
												</span>
											</span>
											<ChevronRight
												aria-hidden='true'
												className='mt-0.5 size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none'
											/>
										</Link>
									</li>
								))}
							</ul>
						</section>
					);
				})}
			</div>
		</UserGuideShell>
	);
}

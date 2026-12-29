import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

export const LEGAL_CONTACT_EMAIL = "ciekoolnn458@gmail.com";
export const LEGAL_LAST_UPDATED = { privacy: "2026-12-29", terms: "2026-12-06" } as const;

export const LEGAL_SECTION_IDS = {
	privacy: [
		"collect",
		"use",
		"googleData",
		"googleCalendar",
		"slack",
		"ai",
		"payments",
		"storage",
		"sharing",
		"rights",
		"contact",
	],
	terms: [
		"acceptance",
		"account",
		"content",
		"acceptableUse",
		"integrations",
		"payments",
		"termination",
		"liability",
		"changes",
		"contact",
	],
} as const;

type LegalDocument = keyof typeof LEGAL_SECTION_IDS;

const externalLink = (chunks: ReactNode) => (
	<a
		href={String(chunks)}
		target='_blank'
		rel='noopener noreferrer'
		className='text-foreground underline underline-offset-4 break-all'
	>
		{chunks}
	</a>
);

const mailLink = (chunks: ReactNode) => (
	<a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className='text-foreground underline underline-offset-4'>
		{chunks}
	</a>
);

export function LegalPage({ document }: { document: LegalDocument }) {
	const t = useTranslations("landing.legal");
	const richValues = { email: LEGAL_CONTACT_EMAIL, link: externalLink, mail: mailLink };

	return (
		<article className='mx-auto max-w-3xl px-4 sm:px-6 py-12 sm:py-20 space-y-10'>
			<header className='space-y-4'>
				<h1 className='text-3xl sm:text-5xl font-bold tracking-tight text-foreground'>{t(`${document}.title`)}</h1>
				<p className='text-sm text-muted-foreground'>{t("lastUpdated", { date: LEGAL_LAST_UPDATED[document] })}</p>
				<p className='rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground'>
					{t("projectNotice")}
				</p>
				<p className='text-base text-muted-foreground leading-relaxed'>{t(`${document}.intro`)}</p>
			</header>

			{LEGAL_SECTION_IDS[document].map((id) => (
				<section key={id} className='space-y-3'>
					<h2 className='text-xl font-semibold text-foreground'>{t(`${document}.sections.${id}.title`)}</h2>
					<p className='text-base text-muted-foreground leading-relaxed whitespace-pre-line'>
						{t.rich(`${document}.sections.${id}.body`, richValues)}
					</p>
				</section>
			))}
		</article>
	);
}

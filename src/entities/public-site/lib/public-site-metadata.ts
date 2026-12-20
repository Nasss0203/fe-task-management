import type { Metadata } from "next";

import type { PublicSitePage } from "../model/public-site.types";

const HIDDEN_FROM_SEARCH = { index: false, follow: false };

function absoluteUrl(value: string | null | undefined): string | undefined {
	return value && /^https?:\/\//i.test(value) ? value : undefined;
}

export function resolvePublicSitePath(path?: string[]): string {
	return !path || path.length === 0 ? "/" : `/${path.join("/")}`;
}

export function buildPublicSiteMetadata(
	sitePage: PublicSitePage | null,
	pageUrl?: string,
	fallbackTitles = { notFound: "Page not found", untitled: "Untitled" },
): Metadata {
	if (!sitePage) {
		return { title: fallbackTitles.notFound, description: null, robots: HIDDEN_FROM_SEARCH };
	}

	const { seo } = sitePage;
	const pageTitle = sitePage.page.title || fallbackTitles.untitled;
	const title =
		sitePage.path === "/"
			? seo.title ?? pageTitle
			: seo.title
				? `${pageTitle} · ${seo.title}`
				: pageTitle;
	const description = seo.description;
	const image = absoluteUrl(sitePage.page.cover_url);
	const images = image ? [{ url: image }] : undefined;
	const favicon = absoluteUrl(sitePage.theme?.favicon_url);

	return {
		title,
		description,
		robots: seo.indexing ? { index: true, follow: true } : HIDDEN_FROM_SEARCH,
		icons: favicon ? { icon: favicon } : undefined,
		openGraph: {
			type: "website",
			title,
			description: description ?? undefined,
			url: absoluteUrl(pageUrl),
			siteName: seo.title ?? undefined,
			images,
		},
		twitter: {
			card: image ? "summary_large_image" : "summary",
			title,
			description: description ?? undefined,
			images: image ? [image] : undefined,
		},
	};
}

export async function fetchPublicSitePageForMetadata(
	subdomain: string,
	path: string,
): Promise<PublicSitePage | null> {
	const baseUrl = process.env.NEXT_PUBLIC_API_URL;

	if (!baseUrl) return null;

	try {
		const response = await fetch(
			`${baseUrl}/public/sites/${encodeURIComponent(subdomain)}?path=${encodeURIComponent(path)}`,
			{ cache: "no-store" },
		);

		if (!response.ok) return null;

		const body = (await response.json()) as { data?: PublicSitePage };

		return body.data ?? null;
	} catch {
		return null;
	}
}

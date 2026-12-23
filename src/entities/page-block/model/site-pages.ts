"use client";

import { createContext, useContext } from "react";

export interface SitePage {
	title: string;
	icon: string | null;
	href: string;
}

export type SitePages = Partial<Record<string, SitePage>>;

const APP_PAGE_URL =
	/^https?:\/\/[^/?#]+\/page\/([0-9a-f-]{36})\/?(?:\?[^#]*)?(#.*)?$/i;

const SitePagesContext = createContext<SitePages>({});

export const SitePagesProvider = SitePagesContext.Provider;

export function useSitePage(pageId: string): SitePage | undefined {
	return useContext(SitePagesContext)[pageId];
}

export function useSiteHref(href: string): string | null {
	const [, pageId = "", hash = ""] = href.match(APP_PAGE_URL) ?? [];
	const page = useSitePage(pageId.toLowerCase());
	return page ? `${page.href}${hash}` : null;
}

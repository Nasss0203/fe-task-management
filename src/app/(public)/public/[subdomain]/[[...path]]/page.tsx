import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { use } from "react";

import { buildPublicSiteUrl } from "@/entities/page-publication/lib/build-public-site-url";
import {
	buildPublicSiteMetadata,
	fetchPublicSitePageForMetadata,
	resolvePublicSitePath,
} from "@/entities/public-site/lib/public-site-metadata";

import { PublicSiteView } from "./public-site-view";

type PublicSiteRouteParams = Promise<{
	subdomain: string;
	path?: string[];
}>;

export async function generateMetadata({
	params,
}: {
	params: PublicSiteRouteParams;
}): Promise<Metadata> {
	const { subdomain, path } = await params;
	const t = await getTranslations("publicSite");
	const resolvedPath = resolvePublicSitePath(path);
	const sitePage = await fetchPublicSitePageForMetadata(subdomain, resolvedPath);

	return buildPublicSiteMetadata(
		sitePage,
		buildPublicSiteUrl({ subdomain, path: resolvedPath }),
		{ notFound: t("notFound"), untitled: t("untitled") },
	);
}

export default function PublicSiteRoute({
	params,
}: {
	params: PublicSiteRouteParams;
}) {
	const { subdomain, path } = use(params);

	return (
		<PublicSiteView subdomain={subdomain} path={resolvePublicSitePath(path)} />
	);
}

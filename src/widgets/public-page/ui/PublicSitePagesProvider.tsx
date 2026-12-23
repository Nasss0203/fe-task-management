import { type ReactNode, useMemo } from "react";

import { SitePagesProvider } from "@/entities/page-block/model/site-pages";
import { usePublicSiteHref } from "@/entities/public-site/lib/use-public-site-href";
import { usePublicSiteNavigation } from "@/entities/public-site/model/public-site.queries";

import { PublicQueryBoundary } from "./PublicSiteSidebar";

interface PublicSitePagesProviderProps {
	subdomain: string;
	children: ReactNode;
}

function PublicSitePagesProviderInner({ subdomain, children }: PublicSitePagesProviderProps) {
	const { data } = usePublicSiteNavigation(subdomain);
	const toSiteHref = usePublicSiteHref();
	const sitePages = useMemo(
		() =>
			Object.fromEntries(
				(data?.pages ?? []).map(({ page_id, title, icon, path }) => [
					page_id,
					{ title, icon, href: toSiteHref(path) },
				]),
			),
		[data?.pages, toSiteHref],
	);

	return <SitePagesProvider value={sitePages}>{children}</SitePagesProvider>;
}

export function PublicSitePagesProvider(props: PublicSitePagesProviderProps) {
	return (
		<PublicQueryBoundary>
			<PublicSitePagesProviderInner {...props} />
		</PublicQueryBoundary>
	);
}

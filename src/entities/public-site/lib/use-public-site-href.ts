import { usePathname } from "next/navigation";
import { useCallback } from "react";

const PATH_BASED_SITE_ROOT = /^\/public\/[^/]+/;

export function usePublicSiteHref(): (path: string) => string {
	const siteRoot = usePathname()?.match(PATH_BASED_SITE_ROOT)?.[0];

	return useCallback(
		(path) => {
			if (!siteRoot) return path;
			return path === "/" ? siteRoot : `${siteRoot}${path}`;
		},
		[siteRoot],
	);
}

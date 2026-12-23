import { QueryClient, QueryClientContext, QueryClientProvider } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type ReactNode, useContext, useMemo, useState } from "react";
import {
	buildPublicNavigationTree,
	getAncestorPageIds,
	normalizeNavigationPath,
} from "@/entities/public-site/lib/build-public-navigation-tree";
import { usePublicSiteHref } from "@/entities/public-site/lib/use-public-site-href";
import { usePublicSiteNavigation } from "@/entities/public-site/model/public-site.queries";
import { Skeleton } from "@/shared/ui/skeleton";
import { PublicNavigationTree } from "./PublicNavigationTree";

interface PublicSiteSidebarProps {
	subdomain: string;
	currentPath: string;
	onNavigate?: (path: string) => void;
	className?: string;
}

function PublicNavigationSkeleton() {
	const t = useTranslations("publicSite");

	return (
		<div
			className='space-y-2 p-3'
			role='status'
			aria-label={t("loadingNavigation")}
		>
			<Skeleton className='h-7 w-3/4' />
			<Skeleton className='ml-4 h-7 w-2/3' />
			<Skeleton className='h-7 w-4/5' />
			<Skeleton className='ml-4 h-7 w-1/2' />
			<Skeleton className='h-7 w-3/5' />
		</div>
	);
}

function PublicSiteSidebarInner({
	subdomain,
	currentPath,
	onNavigate,
	className,
}: PublicSiteSidebarProps) {
	const t = useTranslations("publicSite");
	const { data, isPending, isError } = usePublicSiteNavigation(subdomain);
	const pages = useMemo(() => data?.pages ?? [], [data?.pages]);

	const tree = useMemo(() => buildPublicNavigationTree(pages), [pages]);

	const [userToggledIds, setUserToggledIds] = useState<Record<string, boolean>>({});

	const autoExpandedIds = useMemo(
		() => getAncestorPageIds(pages, currentPath),
		[pages, currentPath],
	);

	const expandedIds = useMemo(() => {
		const set = new Set(autoExpandedIds);
		for (const [id, expanded] of Object.entries(userToggledIds)) {
			if (expanded) {
				set.add(id);
			} else {
				set.delete(id);
			}
		}
		return set;
	}, [autoExpandedIds, userToggledIds]);

	const handleToggleExpand = (pageId: string) => {
		const isCurrentlyExpanded = expandedIds.has(pageId);
		setUserToggledIds((prev) => ({
			...prev,
			[pageId]: !isCurrentlyExpanded,
		}));
	};

	if (isPending) {
		return (
			<div className={className}>
				<PublicNavigationSkeleton />
			</div>
		);
	}

	if (isError) {
		return (
			<div className={className}>
				<p className='p-4 text-xs text-muted-foreground' role='alert'>
					{t("pagesFailed")}
				</p>
			</div>
		);
	}

	if (pages.length === 0) {
		return null;
	}

	return (
		<div className={className}>
			<nav aria-label={t("navigation")} className='p-2'>
				<PublicNavigationTree
					nodes={tree}
					currentPath={currentPath}
					expandedIds={expandedIds}
					onToggleExpand={handleToggleExpand}
					onNavigate={onNavigate}
				/>
			</nav>
		</div>
	);
}

export function PublicQueryBoundary({ children }: { children: ReactNode }) {
	const client = useContext(QueryClientContext);
	const [fallbackClient] = useState(
		() =>
			new QueryClient({
				defaultOptions: { queries: { retry: false } },
			}),
	);

	if (!client) {
		return (
			<QueryClientProvider client={fallbackClient}>{children}</QueryClientProvider>
		);
	}

	return children;
}

export function PublicSiteSidebar(props: PublicSiteSidebarProps) {
	return (
		<PublicQueryBoundary>
			<PublicSiteSidebarInner {...props} />
		</PublicQueryBoundary>
	);
}

interface PublicSiteTitleProps {
	subdomain: string;
	logoUrl?: string | null;
	onNavigate?: (path: string) => void;
}

function PublicSiteTitleInner({ subdomain, logoUrl, onNavigate }: PublicSiteTitleProps) {
	const t = useTranslations("publicSite");
	const toSiteHref = usePublicSiteHref();
	const { data } = usePublicSiteNavigation(subdomain);
	const rootPage = data?.pages.find(
		(page) => normalizeNavigationPath(page.path) === "/",
	);

	if (!rootPage) {
		return <span className='text-sm font-semibold tracking-tight'>{t("pages")}</span>;
	}

	return (
		<Link
			href={toSiteHref(rootPage.path)}
			prefetch={false}
			onClick={() => onNavigate?.(rootPage.path)}
			className='flex min-w-0 items-center gap-2 text-sm font-semibold tracking-tight hover:text-foreground/80'
			data-testid='public-site-title'
		>
			{logoUrl ? (
				<img
					src={logoUrl}
					alt=''
					className='size-5 shrink-0 rounded-sm object-contain'
					data-testid='public-site-logo'
				/>
			) : rootPage.icon ? (
				<span className='shrink-0 text-base leading-none' aria-hidden='true'>
					{rootPage.icon}
				</span>
			) : (
				<FileText className='size-4 shrink-0 text-muted-foreground' aria-hidden='true' />
			)}
			<span className='truncate'>{rootPage.title || t("untitled")}</span>
		</Link>
	);
}

export function PublicSiteTitle(props: PublicSiteTitleProps) {
	return (
		<PublicQueryBoundary>
			<PublicSiteTitleInner {...props} />
		</PublicQueryBoundary>
	);
}

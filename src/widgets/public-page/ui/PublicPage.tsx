"use client";

import { PanelLeft } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Fragment } from "react/jsx-runtime";
import { usePublicSiteHref } from "@/entities/public-site/lib/use-public-site-href";
import type { PublicSitePage } from "@/entities/public-site/model/public-site.types";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { toIntlLocale } from "@/shared/lib/locale-format";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@/shared/ui/breadcrumb";
import { Button } from "@/shared/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/shared/ui/sheet";
import { Skeleton } from "@/shared/ui/skeleton";
import { PublicEditAccessDialog } from "./PublicEditAccessDialog";
import { PublicPageBlockList } from "./PublicPageBlockList";
import { PublicPageEditor } from "./PublicPageEditor";
import { PublicSitePagesProvider } from "./PublicSitePagesProvider";
import { PublicSiteSidebar, PublicSiteTitle } from "./PublicSiteSidebar";

export const DEFAULT_SIDEBAR_WIDTH = 224;
export const MIN_SIDEBAR_WIDTH = 180;
export const MAX_SIDEBAR_WIDTH = 360;
export const COLLAPSE_THRESHOLD = 120;

interface PublicPageProps {
	publicSite: PublicSitePage;
}

export function PublicPage({ publicSite }: PublicPageProps) {
	const t = useTranslations("publicSite");
	const toSiteHref = usePublicSiteHref();
	const locale = useLocale();
	const { page, blocks, breadcrumbs, subdomain, path, capabilities, theme } = publicSite;
	const canInteract = true;
	const canMutate = capabilities.can_update;
	const [editAccessOpen, setEditAccessOpen] = useState(false);
	// Members who may edit get the editor in place; others are asked to sign in or request access.
	const handleBlockClick =
		capabilities.updates_enabled && !canMutate
			? () => setEditAccessOpen(true)
			: undefined;
	const isMobile = useIsMobile();
	const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
	const [lastSidebarWidth, setLastSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
	const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
	const [isSidebarResizing, setIsSidebarResizing] = useState(false);
	const sidebarRef = useRef<HTMLElement>(null);
	const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

	const toggleSidebar = () => {
		if (isSidebarCollapsed) {
			setSidebarWidth(lastSidebarWidth);
			setIsSidebarCollapsed(false);
			return;
		}

		setLastSidebarWidth(sidebarWidth);
		setIsSidebarCollapsed(true);
	};

	const handleResizeStart = (event: React.PointerEvent<HTMLDivElement>) => {
		event.currentTarget.setPointerCapture(event.pointerId);
		setIsSidebarResizing(true);
	};

	const handleResizeMove = (event: React.PointerEvent<HTMLDivElement>) => {
		if (!isSidebarResizing || !sidebarRef.current) return;

		const left = sidebarRef.current.getBoundingClientRect().left;
		const nextWidth = event.clientX - left;
		setSidebarWidth(
			nextWidth < COLLAPSE_THRESHOLD
				? Math.max(0, nextWidth)
				: Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, nextWidth)),
		);
	};

	const handleResizeEnd = (event: React.PointerEvent<HTMLDivElement>) => {
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}

		setIsSidebarResizing(false);
		const left = sidebarRef.current?.getBoundingClientRect().left ?? 0;
		const releasedWidth = event.clientX - left;
		if (releasedWidth < COLLAPSE_THRESHOLD) {
			setIsSidebarCollapsed(true);
			setSidebarWidth(0);
			return;
		}

		const finalWidth = Math.min(
			MAX_SIDEBAR_WIDTH,
			Math.max(MIN_SIDEBAR_WIDTH, releasedWidth),
		);
		setLastSidebarWidth(finalWidth);
		setIsSidebarCollapsed(false);
		setSidebarWidth(finalWidth);
	};

	const handleToggleNavigation = () => {
		if (isMobile) {
			setMobileDrawerOpen((prev) => !prev);
		} else {
			toggleSidebar();
		}
	};

	return (
		<div
			className='flex min-h-screen w-full bg-background text-foreground'
			style={
				theme?.accent_color
					? ({ "--primary": theme.accent_color } as React.CSSProperties)
					: undefined
			}
			data-testid='public-site-frame'
			data-can-interact={canInteract}
			data-can-mutate={canMutate}
		>
			{/* Desktop Sidebar */}
			{!isMobile ? (
				<aside
					ref={sidebarRef}
					className='relative sticky top-0 h-screen shrink-0 overflow-x-hidden overflow-y-auto border-r border-border bg-sidebar/50 backdrop-blur-xs'
					style={{
						width: isSidebarCollapsed ? 0 : sidebarWidth,
						transition: isSidebarResizing ? "none" : "width 300ms ease-in-out",
					}}
					data-testid='public-desktop-sidebar'
				>
					<div
						className='flex h-full shrink-0 flex-col overflow-hidden transition-[transform,opacity] duration-300 ease-in-out'
						style={{
							width: isSidebarCollapsed ? lastSidebarWidth : sidebarWidth,
							transform: isSidebarCollapsed ? "translateX(-12px)" : "translateX(0)",
							opacity: isSidebarCollapsed ? 0 : 1,
						}}
					>
					<div className='flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border/40 px-4'>
						<PublicSiteTitle subdomain={subdomain} logoUrl={theme?.logo_url} />
						<Button
							type='button'
							variant='ghost'
							size='icon'
							className='size-7 text-muted-foreground hover:text-foreground'
							aria-label={t("closeSidebar")}
							onClick={toggleSidebar}
						>
							<PanelLeft className='size-4' />
						</Button>
					</div>
					<PublicSiteSidebar
						subdomain={subdomain}
						currentPath={path}
						onNavigate={() => {}}
					/>
					</div>
					<div
						role='separator'
						aria-orientation='vertical'
						aria-label={t("resizeNavigation")}
						data-testid='public-sidebar-resize-handle'
						className='absolute top-0 right-0 z-30 h-full w-1.5 cursor-col-resize touch-none transition-colors hover:bg-ring/60 active:bg-ring'
						onPointerDown={handleResizeStart}
						onPointerMove={handleResizeMove}
						onPointerUp={handleResizeEnd}
						onPointerCancel={handleResizeEnd}
					/>
				</aside>
			) : null}

			{/* Mobile Drawer */}
			{isMobile ? (
				<Sheet open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
					<SheetContent
						side='left'
						className='flex w-72 flex-col p-0'
						data-testid='public-mobile-sheet'
					>
						<SheetHeader className='border-b border-border p-4'>
							<SheetTitle className='text-sm font-semibold'>
								<PublicSiteTitle
									subdomain={subdomain}
									logoUrl={theme?.logo_url}
									onNavigate={() => setMobileDrawerOpen(false)}
								/>
							</SheetTitle>
							<SheetDescription className='sr-only'>
								{t("navigationMenu")}
							</SheetDescription>
						</SheetHeader>
						<div className='flex-1 overflow-y-auto'>
							<PublicSiteSidebar
								subdomain={subdomain}
								currentPath={path}
								onNavigate={() => setMobileDrawerOpen(false)}
							/>
						</div>
					</SheetContent>
				</Sheet>
			) : null}

			{/* Main Content Area */}
			<div className='flex min-w-0 flex-1 flex-col'>
				{/* Top bar with Navigation Trigger & Breadcrumbs */}
				<header className='sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-border/40 bg-background/80 px-5 backdrop-blur-xs'>
					{isMobile || isSidebarCollapsed ? (
						<Button
							type='button'
							variant='ghost'
							size='icon'
							aria-label={t("toggleNavigation")}
							className='size-8 shrink-0 text-muted-foreground hover:text-foreground'
							onClick={isMobile ? handleToggleNavigation : toggleSidebar}
						>
							<PanelLeft className='size-4' />
						</Button>
					) : null}

					{breadcrumbs?.length ? (
						<Breadcrumb className='min-w-0'>
							<BreadcrumbList className='flex-nowrap'>
								{breadcrumbs.map((crumb, index) => (
									<Fragment key={`${crumb.page_id}-${index}`}>
										{index > 0 ? <BreadcrumbSeparator /> : null}
										<BreadcrumbItem className='min-w-0'>
											{index === breadcrumbs.length - 1 ? (
												<BreadcrumbPage className='truncate font-medium'>
													{crumb.title}
												</BreadcrumbPage>
											) : (
												<BreadcrumbLink
													href={toSiteHref(crumb.path)}
													className='max-w-40 truncate'
												>
													{crumb.title}
												</BreadcrumbLink>
											)}
										</BreadcrumbItem>
									</Fragment>
								))}
							</BreadcrumbList>
						</Breadcrumb>
					) : null}

					{canMutate ? (
						<div className='ml-auto flex shrink-0 items-center gap-2 text-xs'>
							<span className='rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary'>
								{t("editing")}
							</span>
							<Link
								href={`/page/${page.id}`}
								className='text-muted-foreground hover:text-foreground'
							>
								{t("openInApp")}
							</Link>
						</div>
					) : null}
				</header>

				{/* Page Content */}
				<main className='flex-1'>
					<div className='w-full min-w-0'>
						{page.cover_url ? (
							<div className='h-56 w-full overflow-hidden sm:h-72'>
								{/* Public cover URLs can use arbitrary backend-approved hosts. */}
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img
									src={page.cover_url}
									alt=''
									className='h-full w-full object-cover'
								/>
							</div>
						) : null}

						<div className='mx-auto w-full min-w-0 max-w-[1440px] px-4 py-12 md:px-16 lg:px-24'>
							<header className='space-y-4'>
								{page.icon ? (
									<div
										className='text-5xl leading-none'
										aria-hidden='true'
									>
										{page.icon}
									</div>
								) : null}

								<h1 className='break-words text-4xl font-bold'>
									{page.title || t("untitled")}
								</h1>
							</header>

							<div className='mt-12'>
								<PublicSitePagesProvider subdomain={subdomain}>
									{canMutate ? (
										<PublicPageEditor pageId={page.id} />
									) : (
										<PublicPageBlockList
											blocks={blocks}
											subdomain={subdomain}
											path={path}
											onBlockClick={handleBlockClick}
										/>
									)}
								</PublicSitePagesProvider>
							</div>

							<footer className='mt-16 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-6 text-xs text-muted-foreground'>
								<span>{t("lastUpdated", { date: formatUpdatedAt(page.updated_at, locale) })}</span>
								<span>{t("madeWith")}</span>
							</footer>
						</div>
					</div>
				</main>
			</div>

			{capabilities.updates_enabled && !canMutate ? (
				<PublicEditAccessDialog
					pageId={page.id}
					source={{ subdomain, path }}
					authenticated={capabilities.authenticated}
					open={editAccessOpen}
					onOpenChange={setEditAccessOpen}
				/>
			) : null}
		</div>
	);
}

function formatUpdatedAt(value: string, locale: string): string {
	const date = new Date(value);
	return Number.isNaN(date.getTime())
		? value
		: date.toLocaleDateString(toIntlLocale(locale), {
				year: "numeric",
				month: "short",
				day: "numeric",
				timeZone: "UTC",
			});
}

export function PublicPageSkeleton() {
	const t = useTranslations("publicSite");

	return (
		<div
			className='mx-auto w-full min-w-0 max-w-[1440px] space-y-10 px-4 py-12 md:px-16 lg:px-24'
			role='status'
			aria-label={t("loadingPage")}
		>
			<div className='space-y-4'>
				<Skeleton className='size-12 rounded-lg' />
				<Skeleton className='h-11 w-3/5 max-w-lg' />
			</div>
			<div className='space-y-3'>
				<Skeleton className='h-5 w-full' />
				<Skeleton className='h-5 w-11/12' />
				<Skeleton className='h-5 w-4/5' />
			</div>
		</div>
	);
}

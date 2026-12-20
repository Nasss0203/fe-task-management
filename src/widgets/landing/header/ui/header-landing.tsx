"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
	ArrowRight,
	Database,
	FileText,
	Globe,
	LayoutGrid,
	LayoutTemplate,
	Menu,
	Sparkles,
	Users,
} from "lucide-react";
import { useUser } from "@/features/auth";
import { LocaleSwitcher } from "@/features/locale-switch";
import { Button } from "@/shared/ui/button";
import ThemeToggle from "@/shared/ui/dark-mode";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import HeaderMegaMenu from "./header-mega-menu";

const productMegaMenuItems = [
	{
		id: "pages",
		icon: <FileText className='h-5 w-5 text-muted-foreground' />,
		href: "/features#pages-notes",
	},
	{
		id: "database",
		icon: <Database className='h-5 w-5 text-muted-foreground' />,
		href: "/features#database-views",
	},
	{
		id: "team",
		icon: <Users className='h-5 w-5 text-muted-foreground' />,
		href: "/features#team-collaboration",
	},
	{
		id: "templates",
		icon: <LayoutTemplate className='h-5 w-5 text-muted-foreground' />,
		href: "/templates",
	},
	{
		id: "publish",
		icon: <Globe className='h-5 w-5 text-muted-foreground' />,
		href: "/publish",
	},
	{
		id: "ai",
		icon: <Sparkles className='h-5 w-5 text-muted-foreground' />,
		href: "/ai",
	},
];

export const HeaderLanding = () => {
	const t = useTranslations("landing.header");
	const { user, isBootstrapped } = useUser();
	const pathname = usePathname();
	const [isOpen, setIsOpen] = useState(false);

	const isLinkActive = (href: string) => {
		if (href === "/") return pathname === "/";
		return pathname.startsWith(href);
	};

	return (
		<header className='sticky top-4 z-50 mx-auto flex w-full max-w-6xl items-center justify-between rounded-full border border-border/80 bg-surface/90 px-5 py-2.5 backdrop-blur-xl shadow-xs transition-all'>
			{/* Logo */}
			<Link href='/' className='flex items-center gap-2.5 shrink-0'>
				<div className='flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground'>
					<LayoutGrid className='h-5 w-5' />
				</div>
				<span className='text-base font-bold tracking-tight text-foreground'>
					Taskmanly
				</span>
			</Link>

			{/* Desktop Navigation */}
			<nav className='hidden items-center gap-1 lg:flex'>
				<HeaderMegaMenu label={t("product")} items={productMegaMenuItems.map((item) => ({
						...item,
						title: t(`menu.${item.id}.title`),
						description: t(`menu.${item.id}.description`),
					}))} />

				<Link
					href='/features'
					className={`px-3 py-1.5 text-sm font-medium rounded-full transition-colors ${
						isLinkActive("/features")
							? "text-foreground font-semibold bg-muted/70"
							: "text-muted-foreground hover:text-foreground"
					}`}
				>
					{t("features")}
				</Link>

				<Link
					href='/templates'
					className={`px-3 py-1.5 text-sm font-medium rounded-full transition-colors ${
						isLinkActive("/templates")
							? "text-foreground font-semibold bg-muted/70"
							: "text-muted-foreground hover:text-foreground"
					}`}
				>
					{t("templates")}
				</Link>

				<Link
					href='/ai'
					className={`px-3 py-1.5 text-sm font-medium rounded-full transition-colors flex items-center gap-1.5 ${
						isLinkActive("/ai")
							? "text-foreground font-semibold bg-muted/70"
							: "text-muted-foreground hover:text-foreground"
					}`}
				>
					<span>AI</span>
					<span className='rounded-full bg-[#eeeffc] text-[#5e6ad2] border border-[#5e6ad2]/25 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/25 text-[10px] font-semibold px-1.5 py-0.5 leading-none'>
						{t("new")}
					</span>
				</Link>

				<Link
					href='/pricing'
					className={`px-3 py-1.5 text-sm font-medium rounded-full transition-colors ${
						isLinkActive("/pricing")
							? "text-foreground font-semibold bg-muted/70"
							: "text-muted-foreground hover:text-foreground"
					}`}
				>
					{t("pricing")}
				</Link>
			</nav>

			{/* Desktop Actions - Utility Group: Theme Toggle immediately before Go to Workspace */}
			<div className='hidden items-center gap-2.5 md:flex md:max-lg:ml-auto'>
				{isBootstrapped && !user && (
					<Link href='/sign-in'>
						<Button
							variant='ghost'
							className='rounded-lg px-3.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60'
						>
							{t("logIn")}
						</Button>
					</Link>
				)}

				<LocaleSwitcher variant='compact' />
				<ThemeToggle />

				<Link href='/dashboard'>
					<Button className='rounded-lg bg-primary text-primary-foreground hover:bg-primary/85 px-5 text-sm font-medium'>
						{t("goToWorkspace")}
						<ArrowRight className='ml-1.5 h-3.5 w-3.5' />
					</Button>
				</Link>
			</div>

			{/* Mobile Hamburger & Actions (Theme Toggle relocated inside menu) */}
			<div className='flex items-center md:ml-2.5 lg:hidden'>
				<Sheet open={isOpen} onOpenChange={setIsOpen}>
					<SheetTrigger asChild>
						<Button variant='ghost' size='icon' className='h-9 w-9 rounded-full' aria-label={t("openMenu")}>
							<Menu className='h-5 w-5' />
						</Button>
					</SheetTrigger>

					<SheetContent side='right' aria-describedby={undefined} className='flex flex-col gap-6 pt-12 px-6 w-[300px] sm:w-[350px] border-l border-border bg-card shadow-soft overflow-y-auto'>
						<SheetTitle className='sr-only'>{t("menuTitle")}</SheetTitle>
						<div className='flex items-center gap-2.5 pb-4 border-b border-border/60'>
							<div className='flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold'>
								<LayoutGrid className='h-4 w-4' />
							</div>
							<span className='text-base font-bold text-foreground'>Taskmanly</span>
						</div>

						{/* Mobile Nav links */}
						<div className='flex flex-col space-y-1 text-sm font-medium'>
							<Link
								href='/features'
								onClick={() => setIsOpen(false)}
								className={`px-3 py-2.5 rounded-xl transition-colors ${
									isLinkActive("/features")
										? "bg-secondary text-foreground font-semibold"
										: "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
								}`}
							>
								{t("features")}
							</Link>

							<Link
								href='/templates'
								onClick={() => setIsOpen(false)}
								className={`px-3 py-2.5 rounded-xl transition-colors ${
									isLinkActive("/templates")
										? "bg-secondary text-foreground font-semibold"
										: "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
								}`}
							>
								{t("templates")}
							</Link>

							<Link
								href='/ai'
								onClick={() => setIsOpen(false)}
								className={`px-3 py-2.5 rounded-xl transition-colors flex items-center justify-between ${
									isLinkActive("/ai")
										? "bg-secondary text-foreground font-semibold"
										: "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
								}`}
							>
								<span>{t("aiAssistant")}</span>
								<span className='text-[10px] bg-muted text-muted-foreground border border-border font-semibold px-1.5 py-0.5 rounded-full'>
									{t("new")}
								</span>
							</Link>

							<Link
								href='/publish'
								onClick={() => setIsOpen(false)}
								className={`px-3 py-2.5 rounded-xl transition-colors ${
									isLinkActive("/publish")
										? "bg-secondary text-foreground font-semibold"
										: "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
								}`}
							>
								{t("webPublishing")}
							</Link>

							<Link
								href='/pricing'
								onClick={() => setIsOpen(false)}
								className={`px-3 py-2.5 rounded-xl transition-colors ${
									isLinkActive("/pricing")
										? "bg-secondary text-foreground font-semibold"
										: "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
								}`}
							>
								{t("pricing")}
							</Link>
						</div>

						{/* Mobile Utility & Workspace CTA footer */}
						<div className='mt-auto flex flex-col gap-3.5 pt-6 border-t border-border/60'>
							<div className='flex items-center justify-between px-1 text-sm font-medium text-foreground'>
								<span>{t("language")}</span>
								<LocaleSwitcher variant='compact' />
							</div>

							<div className='flex items-center justify-between px-1 text-sm font-medium text-foreground'>
								<span>{t("theme")}</span>
								<ThemeToggle />
							</div>

							<Link href='/dashboard' onClick={() => setIsOpen(false)}>
								<Button className='w-full rounded-xl bg-primary text-primary-foreground hover:bg-primary/85 h-11 font-medium flex items-center justify-center gap-1.5'>
									{t("goToWorkspace")}
									<ArrowRight className='h-4 w-4' />
								</Button>
							</Link>

							{isBootstrapped && !user && (
								<Link href='/sign-in' onClick={() => setIsOpen(false)}>
									<Button
										variant='outline'
										className='w-full rounded-xl h-10 font-medium border-border/80 hover:bg-muted/60'
									>
										{t("logIn")}
									</Button>
								</Link>
							)}
						</div>
					</SheetContent>
				</Sheet>
			</div>
		</header>
	);
};

export default HeaderLanding;

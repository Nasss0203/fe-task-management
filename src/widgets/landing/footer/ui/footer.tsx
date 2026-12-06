import { useTranslations } from "next-intl";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";

export const Footer = () => {
	const t = useTranslations("landing.footer");
	return (
		<footer className='border-t border-border/80 bg-card/60 backdrop-blur-sm mt-8 sm:mt-12'>
			<div className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-16'>
				<div className='grid grid-cols-2 md:grid-cols-4 gap-8 lg:gap-12'>
					{/* Brand Column */}
					<div className='col-span-2 md:col-span-1 space-y-3.5'>
						<Link href='/' className='flex items-center gap-2.5'>
							<div className='flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs'>
								<LayoutGrid className='h-4 w-4' />
							</div>
							<span className='text-lg font-bold tracking-tight text-foreground'>
								Taskmanly
							</span>
						</Link>
						<p className='text-xs text-muted-foreground leading-relaxed max-w-xs'>
							{t("tagline")}
						</p>
					</div>

					{/* Column 1: Product */}
					<div className='space-y-3'>
						<div className='text-xs font-semibold uppercase tracking-wider text-foreground'>
							{t("product")}
						</div>
						<ul className='space-y-2 text-xs text-muted-foreground'>
							<li>
								<Link href='/features' className='hover:text-foreground transition-colors'>
									{t("features")}
								</Link>
							</li>
							<li>
								<Link href='/templates' className='hover:text-foreground transition-colors'>
									{t("templates")}
								</Link>
							</li>
							<li>
								<Link href='/ai' className='hover:text-foreground transition-colors'>
									{t("aiAssistant")}
								</Link>
							</li>
							<li>
								<Link href='/publish' className='hover:text-foreground transition-colors'>
									{t("webPublishing")}
								</Link>
							</li>
						</ul>
					</div>

					{/* Column 2: Resources */}
					<div className='space-y-3'>
						<div className='text-xs font-semibold uppercase tracking-wider text-foreground'>
							{t("resources")}
						</div>
						<ul className='space-y-2 text-xs text-muted-foreground'>
							<li>
								<Link href='/pricing' className='hover:text-foreground transition-colors'>
									{t("pricingPlans")}
								</Link>
							</li>
							<li>
								<Link href='/templates' className='hover:text-foreground transition-colors'>
									{t("templateGallery")}
								</Link>
							</li>
							<li>
								<Link href='/features#database-views' className='hover:text-foreground transition-colors'>
									{t("databaseEngine")}
								</Link>
							</li>
							<li>
								<Link href='/features#team-collaboration' className='hover:text-foreground transition-colors'>
									{t("teamspacesRoles")}
								</Link>
							</li>
						</ul>
					</div>

					{/* Column 3: Account */}
					<div className='space-y-3'>
						<div className='text-xs font-semibold uppercase tracking-wider text-foreground'>
							{t("account")}
						</div>
						<ul className='space-y-2 text-xs text-muted-foreground'>
							<li>
								<Link href='/sign-in' className='hover:text-foreground transition-colors'>
									{t("logIn")}
								</Link>
							</li>
							<li>
								<Link href='/sign-up' className='hover:text-foreground transition-colors'>
									{t("getStartedFree")}
								</Link>
							</li>
							<li>
								<Link href='/dashboard' className='hover:text-foreground transition-colors'>
									{t("dashboard")}
								</Link>
							</li>
						</ul>
					</div>
				</div>

				{/* Bottom Bar */}
				<div className='mt-12 pt-6 border-t border-border/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground'>
					<div>
						© {new Date().getFullYear()} {t("rights")}
					</div>
					<div className='flex items-center gap-6'>
						<Link href='/privacy' className='hover:text-foreground transition-colors'>
							{t("privacy")}
						</Link>
						<Link href='/terms' className='hover:text-foreground transition-colors'>
							{t("terms")}
						</Link>
						<span className='hover:text-foreground cursor-pointer'>{t("security")}</span>
					</div>
				</div>
			</div>
		</footer>
	);
};

export default Footer;

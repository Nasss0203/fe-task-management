import { useTranslations } from "next-intl";
import { SlidersHorizontal, Box, CreditCard, HardDrive, Plug, User, Users, type LucideIcon } from "lucide-react";

import { cn } from "@/shared/lib/utils";
import {
	PERSONAL_SETTINGS_SECTIONS,
	SettingsSection,
	useSettingsDialog,
} from "../model/use-settings-dialog";

const NAV_ITEMS: { value: SettingsSection; label: string; icon: LucideIcon }[] = [
	{ value: "profile", label: "profile", icon: User },
	{ value: "preferences", label: "preferences", icon: SlidersHorizontal },
	{ value: "workspace", label: "workspace", icon: Box },
	{ value: "members", label: "members", icon: Users },
	{ value: "billing", label: "billing", icon: CreditCard },
	{ value: "storage", label: "storage", icon: HardDrive },
	{ value: "connections", label: "connections", icon: Plug },
];

interface SettingsSidebarProps {
	personalOnly?: boolean;
}

const SettingsSidebar = ({ personalOnly = false }: SettingsSidebarProps) => {
	const t = useTranslations("settings.navigation");
	const { section, setSection } = useSettingsDialog();
	const items = personalOnly
		? NAV_ITEMS.filter((item) => PERSONAL_SETTINGS_SECTIONS.includes(item.value))
		: NAV_ITEMS;
	return (
		<nav aria-label={t("sections")} className='shrink-0 border-b bg-sidebar px-2.5 py-4 sm:w-[220px] sm:border-b-0 sm:border-r sm:py-[18px]'>
			<div className='px-2 pb-3 pr-6'>
				<p className='text-[15px] font-semibold leading-[23px] text-foreground'>{t("title")}</p>
				<p className='mt-0.5 hidden text-[11.5px] leading-[17px] text-muted-foreground sm:block'>{t("description")}</p>
			</div>
			<div className='flex gap-0.5 overflow-x-auto sm:flex-col'>
				{items.map((item) => {
					const Icon = item.icon;
					const isActive = section === item.value;
					return (
						<button
							key={item.value}
							type='button'
							aria-current={isActive ? "page" : undefined}
							onClick={() => setSection(item.value)}
							className={cn(
								"flex h-8 shrink-0 items-center gap-[9px] rounded-md px-2.5 text-left text-[13.5px] leading-5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:w-full",
								isActive
									? "bg-sidebar-accent font-medium text-foreground"
									: "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
							)}
						>
							<Icon className={cn("size-[15px] shrink-0 stroke-[1.75]", isActive ? "text-foreground" : "text-muted-foreground")} />
							{t(item.label)}
						</button>
					);
				})}
			</div>
		</nav>
	);
};

export default SettingsSidebar;

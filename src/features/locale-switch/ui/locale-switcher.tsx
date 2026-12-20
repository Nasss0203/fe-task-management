"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { isLocale } from "@/i18n/config";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { setLocale } from "../model/set-locale";

export function LocaleSwitcher({ variant = "default" }: { variant?: "compact" | "default" }) {
	const locale = useLocale();
	const t = useTranslations("common");
	const router = useRouter();
	const [pending, startTransition] = useTransition();
	const busy = useRef(false);
	const compact = variant === "compact";

	function changeLocale(value: string) {
		if (!isLocale(value) || value === locale || busy.current) return;
		busy.current = true;
		startTransition(async () => {
			try {
				await setLocale(value);
				router.refresh();
			} catch {
				toast.error(t("localeChangeFailed"));
			} finally {
				busy.current = false;
			}
		});
	}

	return (
		<Select value={locale} onValueChange={changeLocale} disabled={pending}>
			<SelectTrigger aria-label={t("language")} className={compact ? "h-9 data-[size=default]:h-9" : "w-[180px]"}>
				{compact && <Languages className='size-4' aria-hidden='true' />}
				<SelectValue>{compact ? locale.toUpperCase() : locale === "vi" ? "Tiếng Việt" : "English"}</SelectValue>
			</SelectTrigger>
			<SelectContent position='popper' align='end'>
				<SelectItem value='en'>English</SelectItem>
				<SelectItem value='vi'>Tiếng Việt</SelectItem>
			</SelectContent>
		</Select>
	);
}

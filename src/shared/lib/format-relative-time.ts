import { useLocale, useTranslations } from "next-intl";
import { useCallback } from "react";

export function useFormatRelativeTime() {
	const t = useTranslations("common.relativeTime");
	const locale = useLocale();

	return useCallback(
		(dateString?: string | null): string => {
			if (!dateString) return "";

			const date = new Date(dateString);
			if (isNaN(date.getTime())) return "";

			const now = new Date();
			const diffMs = now.getTime() - date.getTime();
			const diffSec = Math.floor(diffMs / 1000);
			const diffMin = Math.floor(diffSec / 60);
			const diffHours = Math.floor(diffMin / 60);
			const diffDays = Math.floor(diffHours / 24);

			if (diffSec < 60) {
				return t("justNow");
			}
			if (diffMin < 60) {
				return t("minutesAgo", { count: diffMin });
			}
			if (diffHours < 24) {
				return t("hoursAgo", { count: diffHours });
			}
			if (diffDays === 1) {
				return t("yesterday");
			}
			if (diffDays < 7) {
				return t("daysAgo", { count: diffDays });
			}
			return date.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", {
				month: "short",
				day: "numeric",
			});
		},
		[t, locale],
	);
}

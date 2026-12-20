import { parseISO } from "date-fns";

import { toIntlLocale } from "@/shared/lib/locale-format";

export const TEMPLATE_ANALYTICS_SERIES = [
	{ key: "views", color: "var(--chart-1)" },
	{ key: "uses", color: "var(--chart-2)" },
] as const;

export const formatAnalyticsDay = (date: string, locale: string) =>
	parseISO(date).toLocaleDateString(toIntlLocale(locale), {
		month: "short",
		day: "numeric",
	});

export function toIntlLocale(locale: string) {
	return locale === "vi" ? "vi-VN" : "en-US";
}

export function formatDate(
	value: string | number | Date,
	locale: string,
	dateStyle: "medium" | "long" = "medium",
) {
	return new Intl.DateTimeFormat(toIntlLocale(locale), { dateStyle }).format(
		new Date(value),
	);
}

export function formatCompactNumber(value: number, locale: string) {
	return new Intl.NumberFormat(toIntlLocale(locale), {
		notation: "compact",
	}).format(value);
}

export function formatRating(value: number, locale: string) {
	return new Intl.NumberFormat(toIntlLocale(locale), {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1,
	}).format(value);
}

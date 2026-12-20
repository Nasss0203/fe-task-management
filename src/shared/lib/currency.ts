import { toIntlLocale } from "./locale-format";

export function formatMoney(amount: number, currency: string, locale: string) {
	return new Intl.NumberFormat(toIntlLocale(locale), {
		style: "currency",
		currency,
		maximumFractionDigits: 0,
	}).format(amount);
}

export function formatVnd(amount: number, locale: string) {
	return formatMoney(amount, "VND", locale);
}

export const locales = ["en", "vi"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const LOCALE_COOKIE_NAME = "NEXT_LOCALE";

export function isLocale(value: unknown): value is Locale {
	return value === "en" || value === "vi";
}

export function resolveLocale(value: unknown): Locale {
	return isLocale(value) ? value : defaultLocale;
}

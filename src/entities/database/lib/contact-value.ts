import { PropertyType } from "../model/database.types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;
const TOP_LEVEL_DOMAIN_PATTERN = /\.[a-z]{2,}$/i;
const PHONE_CHARACTERS_PATTERN = /^\+?[\d\s().-]+$/;
const NON_PHONE_CHARACTER_PATTERN = /[^\d\s()+.-]/g;
const MIN_PHONE_DIGITS = 7;
const MAX_PHONE_DIGITS = 15;

export const CONTACT_FORMAT_ERRORS: Partial<Record<PropertyType, string>> = {
	[PropertyType.URL]: "Invalid URL",
	[PropertyType.EMAIL]: "Invalid email",
	[PropertyType.PHONE]: "Invalid phone number",
};

function toHttpUrl(value: string): string {
	return SCHEME_PATTERN.test(value) ? value : `https://${value}`;
}

export function isValidUrl(value: string): boolean {
	if (/\s/.test(value)) return false;

	try {
		const url = new URL(toHttpUrl(value));
		return (
			(url.protocol === "http:" || url.protocol === "https:") &&
			TOP_LEVEL_DOMAIN_PATTERN.test(url.hostname)
		);
	} catch {
		return false;
	}
}

export function isValidEmail(value: string): boolean {
	return EMAIL_PATTERN.test(value);
}

export function isValidPhone(value: string): boolean {
	if (!PHONE_CHARACTERS_PATTERN.test(value)) return false;

	const digits = value.replace(/\D/g, "").length;

	return digits >= MIN_PHONE_DIGITS && digits <= MAX_PHONE_DIGITS;
}

export function filterContactInput(type: PropertyType, value: string): string {
	return type === PropertyType.PHONE
		? value.replace(NON_PHONE_CHARACTER_PATTERN, "")
		: value;
}

export function isValidContactValue(type: PropertyType, value: string): boolean {
	switch (type) {
		case PropertyType.URL:
			return isValidUrl(value);
		case PropertyType.EMAIL:
			return isValidEmail(value);
		case PropertyType.PHONE:
			return isValidPhone(value);
		default:
			return true;
	}
}

export function contactHref(type: PropertyType, value: string): string | null {
	const text = value.trim();

	if (!text || !isValidContactValue(type, text)) return null;

	switch (type) {
		case PropertyType.URL:
			return toHttpUrl(text);
		case PropertyType.EMAIL:
			return `mailto:${text}`;
		case PropertyType.PHONE:
			return `tel:${text.replace(/[^\d+]/g, "")}`;
		default:
			return null;
	}
}

export type DatabaseDateValue = {
	start: string;
	end?: string | null;
	timeZone?: string | null;
};

const DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

export const hasTime = (raw: unknown): boolean =>
	typeof raw === "string" && DATE_TIME_PATTERN.test(raw);

export function browserTimeZone(): string {
	try {
		return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
	} catch {
		return "UTC";
	}
}

export const EDITABLE_CELL_TYPES = new Set([
	"TITLE",
	"TEXT",
	"NUMBER",
	"DATE",
	"URL",
	"EMAIL",
	"PHONE",
]);

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

function dateStart(value: unknown): string {
	if (typeof value === "string") return value.slice(0, 10);
	if (value && typeof value === "object" && "start" in value && typeof value.start === "string") {
		return value.start.slice(0, 10);
	}
	return "";
}

function dateEnd(value: unknown): string | null {
	if (value && typeof value === "object" && "end" in value && typeof value.end === "string") {
		return value.end.slice(0, 10);
	}
	return null;
}

export function toCellDraft(type: string, value: unknown): string {
	if (value === null || value === undefined) return "";
	if (type === "DATE") return dateStart(value);
	if (typeof value === "number") return String(value);
	return typeof value === "string" ? value : "";
}

export type ParsedCell = { ok: true; value: unknown } | { ok: false };

export function parseCellDraft(type: string, draft: string, previous: unknown): ParsedCell {
	const trimmed = draft.trim();
	if (!trimmed) return { ok: true, value: null };

	if (type === "NUMBER") {
		const number = Number(trimmed.replace(",", "."));
		return Number.isFinite(number) ? { ok: true, value: number } : { ok: false };
	}

	if (type === "DATE") {
		if (!DATE_KEY.test(trimmed)) return { ok: false };
		const end = dateEnd(previous);
		return { ok: true, value: end && end > trimmed ? { start: trimmed, end } : { start: trimmed } };
	}

	return { ok: true, value: trimmed };
}

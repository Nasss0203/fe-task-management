export const EMBED_WIDTHS = [50, 75, 100] as const;
export const EMBED_ALIGNS = ["left", "center"] as const;
export const EMBED_ASPECTS = ["auto", "16:9", "4:3", "1:1", "custom"] as const;
export const MIN_EMBED_HEIGHT = 120;
export const MAX_EMBED_HEIGHT = 1200;

export type EmbedWidth = (typeof EMBED_WIDTHS)[number];
export type EmbedAlign = (typeof EMBED_ALIGNS)[number];
export type EmbedAspect = (typeof EMBED_ASPECTS)[number];

export interface EmbedLayout {
	width: EmbedWidth;
	align: EmbedAlign;
	aspect: EmbedAspect;
	aspectRatio: string | null;
	height: number | null;
}

const ASPECT_RATIOS: Partial<Record<EmbedAspect, string>> = {
	"16:9": "16 / 9",
	"4:3": "4 / 3",
	"1:1": "1 / 1",
};

function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
	return allowed.includes(value as T) ? (value as T) : fallback;
}

export function isValidEmbedHeight(value: unknown): value is number {
	return (
		Number.isInteger(value) &&
		(value as number) >= MIN_EMBED_HEIGHT &&
		(value as number) <= MAX_EMBED_HEIGHT
	);
}

export function getEmbedLayout(
	styleConfig: Record<string, unknown> | null | undefined,
	defaultHeight: number,
): EmbedLayout {
	const style = styleConfig ?? {};
	const width = pick(style.width, EMBED_WIDTHS, 100);
	const align = width === 100 ? "left" : pick(style.align, EMBED_ALIGNS, "left");
	const customHeight = isValidEmbedHeight(style.height) ? style.height : null;
	const requested = pick(style.aspect, EMBED_ASPECTS, "auto");
	const aspect = requested === "custom" && customHeight === null ? "auto" : requested;
	const aspectRatio = ASPECT_RATIOS[aspect] ?? null;

	return {
		width,
		align,
		aspect,
		aspectRatio,
		height: aspectRatio ? null : aspect === "custom" ? customHeight : defaultHeight,
	};
}

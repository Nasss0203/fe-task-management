export type CustomColor = `#${string}`;

export const HEX_COLOR_PATTERN = "#[0-9a-fA-F]{6}";

const HEX_COLOR = new RegExp(`^${HEX_COLOR_PATTERN}$`);

const MIN_CONTRAST = 4.5;
const LIGHT_PAGE = "#ffffff";
const DARK_PAGE = "#191919";
const STEPS = 50;

export function parseHexColor(value: unknown): CustomColor | null {
	return typeof value === "string" && HEX_COLOR.test(value)
		? (value.toLowerCase() as CustomColor)
		: null;
}

const channelsOf = (color: CustomColor) =>
	[1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16));

function luminance(color: CustomColor): number {
	const [red, green, blue] = channelsOf(color).map((channel) => {
		const value = channel / 255;
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: CustomColor, second: CustomColor): number {
	const [darker, lighter] = [luminance(first), luminance(second)].sort(
		(a, b) => a - b,
	);
	return (lighter + 0.05) / (darker + 0.05);
}

export const isReadable = (text: CustomColor, background: CustomColor) =>
	contrast(text, background) >= MIN_CONTRAST;

export const getTextOn = (background: CustomColor) =>
	contrast("#000000", background) >= contrast("#ffffff", background)
		? "#000000"
		: "#ffffff";

function makeReadable(text: CustomColor, page: CustomColor): CustomColor {
	const target = channelsOf(getTextOn(page));
	const channels = channelsOf(text);

	for (let step = 0; step < STEPS; step += 1) {
		const candidate: CustomColor = `#${channels
			.map((channel, index) =>
				Math.round(channel + ((target[index] - channel) * step) / STEPS)
					.toString(16)
					.padStart(2, "0"),
			)
			.join("")}`;
		if (isReadable(candidate, page)) return candidate;
	}
	return getTextOn(page);
}

export const getTextOnPage = (text: CustomColor) =>
	`light-dark(${makeReadable(text, LIGHT_PAGE)}, ${makeReadable(text, DARK_PAGE)})`;

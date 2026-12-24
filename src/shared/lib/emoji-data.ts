import type { Emoji, MessagesDataset } from "emojibase";
import type { EmojiData } from "frimousse";

type EmojiLanguage = "en" | "vi";

const EMOJI_FONTS =
	"'Apple Color Emoji', 'Noto Color Emoji', 'Twemoji Mozilla', 'Android Emoji', 'EmojiSymbols', 'Segoe UI Emoji', sans-serif";
const SKIN_TONES = [
	"light",
	"medium-light",
	"medium",
	"medium-dark",
	"dark",
] as const;
const REGION_FLAG_SAMPLE = "🇻🇳";

const datasets: Record<
	EmojiLanguage,
	() => Promise<{ emojis: Emoji[]; messages: MessagesDataset }>
> = {
	en: async () => {
		const [emojis, messages] = await Promise.all([
			import("emojibase-data/en/data.json"),
			import("emojibase-data/en/messages.json"),
		]);
		return {
			emojis: emojis.default as Emoji[],
			messages: messages.default as MessagesDataset,
		};
	},
	vi: async () => {
		const [emojis, messages] = await Promise.all([
			import("emojibase-data/vi/data.json"),
			import("emojibase-data/vi/messages.json"),
		]);
		return {
			emojis: emojis.default as Emoji[],
			messages: messages.default as MessagesDataset,
		};
	},
};

function removeDiacritics(text: string): string {
	return text
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.replace(/đ/g, "d")
		.replace(/Đ/g, "D");
}

function capitalize(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}

export function createEmojiSupportCheck(): (emoji: string) => boolean {
	const size = 2;
	const canvas = document.createElement("canvas");
	canvas.width = size;
	canvas.height = size;
	const context = canvas.getContext("2d", { willReadFrequently: true });
	if (!context) return () => true;

	context.font = `${size}px ${EMOJI_FONTS}`;
	context.textBaseline = "middle";

	const paint = (emoji: string, color: string) => {
		context.clearRect(0, 0, size, size);
		context.fillStyle = color;
		context.fillText(emoji, 0, 0);
		return context.getImageData(0, 0, size, size).data;
	};

	return (emoji) => {
		if (context.measureText(emoji).width >= size * 2) return false;
		const blue = paint(emoji, "#00f");
		const red = paint(emoji, "#f00");
		return blue.every((value, index) => value === red[index]);
	};
}

export async function loadEmojiData(
	locale: string,
	isSupported = createEmojiSupportCheck(),
): Promise<EmojiData> {
	const language: EmojiLanguage = locale === "vi" ? "vi" : "en";
	const { emojis, messages } = await datasets[language]();

	const sampleByVersion = new Map<number, string>();
	for (const { version, emoji } of emojis) {
		if (!sampleByVersion.has(version)) sampleByVersion.set(version, emoji);
	}
	const supportedVersions = [...sampleByVersion]
		.filter(([, sample]) => isSupported(sample))
		.map(([version]) => version);
	const latestVersion = supportedVersions.length
		? Math.max(...supportedVersions)
		: Infinity;
	const supportsRegionFlags = isSupported(REGION_FLAG_SAMPLE);
	const groups = messages.groups.filter((group) => group.key !== "component");
	const pickableGroups = new Set<number>(groups.map((group) => group.order));
	const regionFlagSubgroups = new Set<number>(
		messages.subgroups
			.filter(({ key }) => key === "country-flag" || key === "subdivision-flag")
			.map((subgroup) => subgroup.order),
	);

	return {
		locale: language,
		categories: groups.map((group) => ({
			index: group.order,
			label: capitalize(group.message),
		})),
		skinTones: Object.fromEntries(
			messages.skinTones.map((tone) => [tone.key, capitalize(tone.message)]),
		) as EmojiData["skinTones"],
		emojis: emojis.flatMap((entry) => {
			if (entry.group === undefined || !pickableGroups.has(entry.group)) {
				return [];
			}
			if (entry.version > latestVersion) return [];
			if (!supportsRegionFlags && regionFlagSubgroups.has(entry.subgroup ?? -1)) {
				return [];
			}

			const tags = entry.tags ?? [];
			const skins = entry.skins?.filter(
				(skin) => typeof skin.tone === "number",
			);

			return {
				emoji: entry.emoji,
				category: entry.group,
				version: entry.version,
				label: capitalize(entry.label),
				tags: [
					...new Set([...tags, ...[entry.label, ...tags].map(removeDiacritics)]),
				],
				skins: skins?.length
					? (Object.fromEntries(
							skins.map((skin) => [
								SKIN_TONES[(skin.tone as number) - 1],
								skin.emoji,
							]),
						) as EmojiData["emojis"][number]["skins"])
					: undefined,
			};
		}),
	};
}

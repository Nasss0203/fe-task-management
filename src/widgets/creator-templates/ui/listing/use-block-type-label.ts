import { useTranslations } from "next-intl";

export function useBlockTypeLabel() {
	const t = useTranslations("creator.blockTypes");
	return (type: string) => {
		const key = type as "TEXT";
		return t.has(key) ? t(key) : type;
	};
}

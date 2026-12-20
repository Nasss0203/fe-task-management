import { createTranslator } from "next-intl";

import type { Locale } from "@/i18n/config";
import type { AiChatTranslator } from "@/widgets/ai-chat/model/types";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";

export function createAiChatTranslator(locale: Locale = "en") {
	return createTranslator({
		locale,
		messages: locale === "vi" ? vi : en,
		namespace: "aiChat",
	}) as unknown as AiChatTranslator;
}

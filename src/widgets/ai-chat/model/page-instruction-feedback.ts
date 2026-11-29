import type { GeneratePagePlanFromInstructionResponse } from "@/entities/ai-assistant/model/ai-assistant.types";
import type { AiChatTranslator } from "./types";

export function getPageInstructionFeedback(
	t: AiChatTranslator,
	result: GeneratePagePlanFromInstructionResponse,
): string {
	switch (result.status) {
		case "UNSUPPORTED_OPERATION":
			return t("instruction.unsupported");
		case "NOT_A_PAGE_MODIFICATION":
			return t("instruction.notModification");
		case "NEEDS_CLARIFICATION":
			if (result.reason === "MISSING_CHECKLIST_ITEMS")
				return t("instruction.missingItems");
			return result.reason === "MISSING_CURRENT_PAGE"
				? t("instruction.missingPage")
				: result.reason === "UNRESOLVED_PAGE"
					? t("instruction.unresolvedPage")
					: t("instruction.unclear");
		case "PAGE_NOT_FOUND":
			return t("instruction.pageNotFound");
		case "AMBIGUOUS_PAGE":
			return t("instruction.ambiguousPage");
		case "PLAN_GENERATED":
			return t("instruction.planReady", { title: result.page.title });
		case "PLAN_NEEDS_MORE_CONTEXT":
			return t("instruction.planNeedsContext", { title: result.page.title });
	}
}

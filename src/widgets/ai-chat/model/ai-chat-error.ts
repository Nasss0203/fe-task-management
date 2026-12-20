import axios from "axios";

import { getApiErrorCode, getFriendlyApiErrorMessage } from "@/shared/lib/api-error-message";
import { AiModificationActionError } from "./ai-modification-action";
import type { AiChatTranslator } from "./types";

export { isAiAuthorizationDenial } from "@/entities/ai-assistant/model/ai-assistant.authorization";

export function getUnifiedAskError(t: AiChatTranslator, error: unknown): { kind: "error" | "timeout"; message: string } {
	if (axios.isAxiosError(error)) {
		if (!error.response && ["ECONNABORTED", "ETIMEDOUT", "ERR_NETWORK"].includes(error.code ?? "")) return {
			kind: "timeout", message: t("errors.outcomeUnknown"),
		};
		if (error.response?.status === 400) return { kind: "error", message: t("errors.badRequest") };
		if (error.response?.status === 404) return { kind: "error", message: t("errors.askNotFound") };
	}
	return { kind: "error", message: getAiChatErrorMessage(t, error, t("errors.askFailed")) };
}

/** Safe, actionable feedback for AI requests; never expose raw server errors. */
export function getAiChatErrorMessage(t: AiChatTranslator, error: unknown, fallback: string): string {
	if (error instanceof AiModificationActionError) return getAiChatErrorMessage(t, error.cause, t(`actionErrors.${error.key}`));
	if (axios.isAxiosError(error)) {
		switch (error.response?.status) {
			case 401:
				return t("errors.sessionExpired");
			case 403:
				return t("errors.forbidden");
			case 404:
				return t("errors.notFound");
			case 409:
				return t("errors.conflict");
			case 429:
				return getApiErrorCode(error) === "AI_DAILY_LIMIT_REACHED"
					? t("errors.dailyLimit")
					: t("errors.rateLimit");
			case 502:
				return t("errors.unavailable");
		}
	}
	return getFriendlyApiErrorMessage(error, fallback);
}

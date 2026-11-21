import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";

import { getAiChatErrorMessage, getUnifiedAskError } from "@/widgets/ai-chat/model/ai-chat-error";

function tooMany(code?: string): AxiosError {
	return new AxiosError("remote error", "ERR_BAD_RESPONSE", undefined, undefined, {
		status: 429,
		data: { statusCode: 429, code, message: "Daily AI request limit reached" },
	} as never);
}

describe("AI daily limit errors", () => {
	it("tells the user today's AI requests are used up", () => {
		expect(getAiChatErrorMessage(tooMany("AI_DAILY_LIMIT_REACHED"), "Generic failure"))
			.toBe("You have used today's AI requests. Please try again tomorrow.");
		expect(getUnifiedAskError(tooMany("AI_DAILY_LIMIT_REACHED")))
			.toEqual({ kind: "error", message: "You have used today's AI requests. Please try again tomorrow." });
	});

	it("asks to wait a minute for the per-minute rate limit", () => {
		expect(getAiChatErrorMessage(tooMany("RATE_LIMIT_EXCEEDED"), "Generic failure"))
			.toBe("Too many AI requests. Please wait a minute and try again.");
		expect(getAiChatErrorMessage(tooMany(), "Generic failure"))
			.toBe("Too many AI requests. Please wait a minute and try again.");
	});
});
